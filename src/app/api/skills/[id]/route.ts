import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { cache } from '@/lib/cache';
import { requireAuth } from '@/lib/api-auth';

const KNOWN_TOOLS = ['web_search', 'schema_validator', 'code_generator', 'file_reader', 'data_analyzer'];

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const userId = auth.userId;

    const { id } = await params;
    const body = await request.json();
    const { name, slug, description, sourceType, sourceRef, promptModule, allowedTools, configSchema, version, isActive } = body;

    const skill = await db.skill.findUnique({ where: { id } });
    if (!skill) {
      return NextResponse.json({ error: 'Skill not found.' }, { status: 404 });
    }

    // Verify access
    if (skill.scope === 'WORKSPACE' && skill.workspaceId) {
      const membership = await db.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId: skill.workspaceId, userId } },
      });
      const workspace = await db.workspace.findUnique({ where: { id: skill.workspaceId } });
      if (!membership && workspace?.ownerId !== userId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
      }
      if (membership && membership.role === 'viewer') {
        return NextResponse.json({ error: 'Viewers cannot edit skills.' }, { status: 403 });
      }
    } else {
      // Global skills: only admins can edit
      const user = await db.user.findUnique({ where: { id: userId } });
      if (!user || user.role !== 'admin') {
        return NextResponse.json({ error: 'Only admins can edit global skills.' }, { status: 403 });
      }
    }

    // Validate promptModule if provided
    if (promptModule && promptModule.length > 8000) {
      return NextResponse.json({ error: 'promptModule must not exceed 8000 characters.' }, { status: 400 });
    }

    // Validate allowedTools if provided
    if (allowedTools) {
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
    }

    // Check slug uniqueness if changing
    if (slug && slug !== skill.slug) {
      const existingSlug = await db.skill.findUnique({ where: { slug } });
      if (existingSlug) {
        return NextResponse.json({ error: 'A skill with this slug already exists.' }, { status: 409 });
      }
    }

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (slug !== undefined) updateData.slug = slug;
    if (description !== undefined) updateData.description = description;
    if (sourceType !== undefined) updateData.sourceType = sourceType;
    if (sourceRef !== undefined) updateData.sourceRef = sourceRef;
    if (promptModule !== undefined) updateData.promptModule = promptModule;
    if (allowedTools !== undefined) {
      const parsed = typeof allowedTools === 'string' ? allowedTools : JSON.stringify(allowedTools);
      updateData.allowedTools = parsed;
    }
    if (configSchema !== undefined) {
      updateData.configSchema = typeof configSchema === 'string' ? configSchema : JSON.stringify(configSchema);
    }
    if (version !== undefined) updateData.version = version;
    if (isActive !== undefined) updateData.isActive = isActive;

    const updated = await db.skill.update({
      where: { id },
      data: updateData,
    });

    // Invalidate cache
    cache.invalidateByPrefix('skills:');
    if (skill.workspaceId) {
      cache.invalidateByTag(`workspace_skills:${skill.workspaceId}`);
    }

    return NextResponse.json({ skill: updated });
  } catch (error) {
    console.error('Update skill error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const userId = auth.userId;

    const { id } = await params;

    const skill = await db.skill.findUnique({ where: { id } });
    if (!skill) {
      return NextResponse.json({ error: 'Skill not found.' }, { status: 404 });
    }

    // Verify access
    if (skill.scope === 'WORKSPACE' && skill.workspaceId) {
      const membership = await db.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId: skill.workspaceId, userId } },
      });
      const workspace = await db.workspace.findUnique({ where: { id: skill.workspaceId } });
      if (!membership && workspace?.ownerId !== userId) {
        return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
      }
      if (membership && membership.role === 'viewer') {
        return NextResponse.json({ error: 'Viewers cannot delete skills.' }, { status: 403 });
      }
    } else {
      const user = await db.user.findUnique({ where: { id: userId } });
      if (!user || user.role !== 'admin') {
        return NextResponse.json({ error: 'Only admins can delete global skills.' }, { status: 403 });
      }
    }

    // Soft delete
    await db.skill.update({
      where: { id },
      data: { isActive: false },
    });

    // Invalidate cache
    cache.invalidateByPrefix('skills:');
    if (skill.workspaceId) {
      cache.invalidateByTag(`workspace_skills:${skill.workspaceId}`);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete skill error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}