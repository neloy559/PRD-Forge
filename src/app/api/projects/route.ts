import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { rateLimiter, RATE_LIMITS } from '@/lib/rate-limit';
import { requireAuth } from '@/lib/api-auth';

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const userId = auth.userId;

    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get('workspaceId');

    const rateResult = rateLimiter.check(`api:${userId}`, RATE_LIMITS.GENERAL_API.limit, RATE_LIMITS.GENERAL_API.windowMs);
    if (!rateResult.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rateResult.retryAfterMs ?? 60000) / 1000)) } }
      );
    }

    // Find all workspace IDs the user belongs to
    const memberships = await db.workspaceMember.findMany({
      where: { userId },
      select: { workspaceId: true },
    });
    const memberWorkspaceIds = memberships.map((m) => m.workspaceId);

    // Also include workspaces the user owns
    const ownedWorkspaces = await db.workspace.findMany({
      where: { ownerId: userId },
      select: { id: true },
    });
    const ownedWorkspaceIds = ownedWorkspaces.map((w) => w.id);

    const allWorkspaceIds = [...new Set([...memberWorkspaceIds, ...ownedWorkspaceIds])];

    if (allWorkspaceIds.length === 0) {
      return NextResponse.json({ projects: [] });
    }

    const whereClause: Record<string, unknown> = { workspaceId: { in: allWorkspaceIds } };
    if (workspaceId) {
      if (!allWorkspaceIds.includes(workspaceId)) {
        return NextResponse.json({ error: 'Workspace not found or access denied.' }, { status: 403 });
      }
      whereClause.workspaceId = workspaceId;
    }

    const projects = await db.project.findMany({
      where: whereClause,
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: { select: { conversations: true, prdVersions: true } },
        prdVersions: {
          orderBy: { version: 'desc' },
          take: 1,
          select: { id: true, version: true, title: true, status: true, createdAt: true },
        },
      },
    });

    return NextResponse.json({
      projects: projects.map((p) => ({
        id: p.id,
        workspaceId: p.workspaceId,
        name: p.name,
        description: p.description,
        mode: p.mode,
        status: p.status,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        conversationCount: p._count.conversations,
        latestPrdVersion: p.prdVersions[0] || null,
      })),
    });
  } catch (error) {
    console.error('List projects error:', error);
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
    const { workspaceId: bodyWorkspaceId, name, description, mode } = body;

    if (!name) {
      return NextResponse.json({ error: 'name is required.' }, { status: 400 });
    }

    // Auto-resolve workspace if not provided
    let workspaceId = bodyWorkspaceId;
    if (!workspaceId) {
      const ownedWorkspace = await db.workspace.findFirst({
        where: { ownerId: userId },
        select: { id: true },
      });
      if (!ownedWorkspace) {
        return NextResponse.json({ error: 'No workspace found. Create one first.' }, { status: 400 });
      }
      workspaceId = ownedWorkspace.id;
    }

    // Verify the user is a member of the workspace
    const membership = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });

    if (!membership) {
      // Also check if user is the owner
      const workspace = await db.workspace.findUnique({ where: { id: workspaceId } });
      if (!workspace || workspace.ownerId !== userId) {
        return NextResponse.json({ error: 'Access denied to this workspace.' }, { status: 403 });
      }
    }

    if (membership && membership.role === 'viewer') {
      return NextResponse.json({ error: 'Viewers cannot create projects.' }, { status: 403 });
    }

    const project = await db.project.create({
      data: {
        workspaceId,
        name,
        description: description || null,
        mode: mode || 'non-coder',
      },
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    console.error('Create project error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}