import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { rateLimiter, RATE_LIMITS } from '@/lib/rate-limit';
import { cache } from '@/lib/cache';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { requireAuth } from '@/lib/api-auth';

const KNOWN_TOOLS = ['web_search', 'schema_validator', 'code_generator', 'file_reader', 'data_analyzer'];

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const userId = auth.userId;

    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get('workspaceId');
    const scope = searchParams.get('scope');

    const rateResult = rateLimiter.check(`api:${userId}`, RATE_LIMITS.GENERAL_API.limit, RATE_LIMITS.GENERAL_API.windowMs);
    if (!rateResult.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rateResult.retryAfterMs ?? 60000) / 1000)) } }
      );
    }

    const whereClause: Record<string, unknown> = { isActive: true };

    if (scope === 'GLOBAL') {
      whereClause.scope = 'GLOBAL';
    } else if (scope === 'WORKSPACE' && workspaceId) {
      // Verify workspace access
      const membership = await db.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId } },
      });
      const workspace = await db.workspace.findUnique({ where: { id: workspaceId } });
      if (!membership && workspace?.ownerId !== userId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
      }
      whereClause.scope = 'WORKSPACE';
      whereClause.workspaceId = workspaceId;
    } else {
      // Return all active skills the user has access to
      // Global skills + workspace-specific skills from user's workspaces
      const memberships = await db.workspaceMember.findMany({
        where: { userId },
        select: { workspaceId: true },
      });
      const ownedWorkspaces = await db.workspace.findMany({
        where: { ownerId: userId },
        select: { id: true },
      });
      const allWorkspaceIds = [
        ...new Set([
          ...memberships.map((m) => m.workspaceId),
          ...ownedWorkspaces.map((w) => w.id),
        ]),
      ];

      whereClause.OR = [
        { scope: 'GLOBAL' },
        { scope: 'WORKSPACE', workspaceId: { in: allWorkspaceIds } },
      ];
    }

    const skills = await db.skill.findMany({
      where: whereClause,
      select: {
        id: true,
        scope: true,
        workspaceId: true,
        name: true,
        slug: true,
        description: true,
        sourceType: true,
        version: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: [{ scope: 'asc' }, { name: 'asc' }],
    });

    return NextResponse.json({ skills });
  } catch (error) {
    console.error('List skills error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const userId = auth.userId;

    const body = await request.json();
    const { scope, workspaceId, name, slug, description, sourceType, sourceRef, promptModule, allowedTools, configSchema, version } = body;

    // Validation
    if (!name || !slug || !description || !promptModule || !allowedTools) {
      return NextResponse.json(
        { error: 'name, slug, description, promptModule, and allowedTools are required.' },
        { status: 400 }
      );
    }

    if (promptModule.length > 8000) {
      return NextResponse.json({ error: 'promptModule must not exceed 8000 characters.' }, { status: 400 });
    }

    // Validate allowedTools
    let parsedTools: string[];
    try {
      if (typeof allowedTools === 'string') {
        parsedTools = JSON.parse(allowedTools);
      } else if (Array.isArray(allowedTools)) {
        parsedTools = allowedTools;
      } else {
        return NextResponse.json({ error: 'allowedTools must be a JSON array.' }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ error: 'allowedTools must be valid JSON.' }, { status: 400 });
    }

    const invalidTools = parsedTools.filter((t: string) => !KNOWN_TOOLS.includes(t));
    if (invalidTools.length > 0) {
      return NextResponse.json(
        { error: `Unknown tools: ${invalidTools.join(', ')}. Allowed: ${KNOWN_TOOLS.join(', ')}` },
        { status: 400 }
      );
    }

    // Validate workspace access for workspace-scoped skills
    if (scope === 'WORKSPACE') {
      if (!workspaceId) {
        return NextResponse.json({ error: 'workspaceId is required for WORKSPACE scope.' }, { status: 400 });
      }
      const membership = await db.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId } },
      });
      const workspace = await db.workspace.findUnique({ where: { id: workspaceId } });
      if (!membership && workspace?.ownerId !== userId) {
        return NextResponse.json({ error: 'Access denied to this workspace.' }, { status: 403 });
      }
      if (membership && membership.role === 'viewer') {
        return NextResponse.json({ error: 'Viewers cannot create skills.' }, { status: 403 });
      }
    }

    // Check slug uniqueness
    const existingSkill = await db.skill.findUnique({ where: { slug } });
    if (existingSkill) {
      return NextResponse.json({ error: 'A skill with this slug already exists.' }, { status: 409 });
    }

    // Parse configSchema if provided
    let configSchemaStr: string | undefined;
    if (configSchema) {
      configSchemaStr = typeof configSchema === 'string' ? configSchema : JSON.stringify(configSchema);
    }

    const skill = await db.skill.create({
      data: {
        scope: scope || 'GLOBAL',
        workspaceId: scope === 'WORKSPACE' ? workspaceId : null,
        name,
        slug,
        description,
        sourceType: sourceType || 'LOCAL_FOLDER',
        sourceRef: sourceRef || null,
        promptModule,
        allowedTools: JSON.stringify(parsedTools),
        configSchema: configSchemaStr,
        version: version || '1.0.0',
        isActive: true,
        installedBy: userId,
      },
    });

    // Invalidate skill cache
    cache.invalidateByPrefix('skills:');
    if (workspaceId) {
      cache.invalidateByTag(`workspace_skills:${workspaceId}`);
    }

    return NextResponse.json({ skill }, { status: 201 });
  } catch (error) {
    console.error('Create skill error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}