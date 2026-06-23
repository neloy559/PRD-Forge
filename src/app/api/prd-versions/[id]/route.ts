import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { cache } from '@/lib/cache';
import { requireAuth } from '@/lib/api-auth';

export async function GET(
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

    // Check cache first
    const cached = cache.get<Record<string, unknown>>(`prd_version:${id}`);
    if (cached) {
      return NextResponse.json({ prdVersion: cached });
    }

    const prdVersion = await db.prdVersion.findUnique({
      where: { id },
      include: {
        project: {
          select: { workspaceId: true },
        },
      },
    });

    if (!prdVersion) {
      return NextResponse.json({ error: 'PRD version not found.' }, { status: 404 });
    }

    // Verify access
    const membership = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: prdVersion.project.workspaceId, userId } },
    });
    const workspace = await db.workspace.findUnique({ where: { id: prdVersion.project.workspaceId } });
    const isOwner = workspace?.ownerId === userId;

    if (!membership && !isOwner) {
      return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
    }

    const data = {
      id: prdVersion.id,
      projectId: prdVersion.projectId,
      version: prdVersion.version,
      title: prdVersion.title,
      content: prdVersion.content,
      summary: prdVersion.summary,
      techStack: prdVersion.techStack ? JSON.parse(prdVersion.techStack) : null,
      dbSchema: prdVersion.dbSchema ? JSON.parse(prdVersion.dbSchema) : null,
      erdData: prdVersion.erdData ? JSON.parse(prdVersion.erdData) : null,
      status: prdVersion.status,
      createdAt: prdVersion.createdAt,
    };

    // Cache it
    cache.set(`prd_version:${id}`, data, 24 * 60 * 60 * 1000);

    return NextResponse.json({ prdVersion: data });
  } catch (error) {
    console.error('Get PRD version error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}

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
    const { title, content, status } = body;

    if (status && !['draft', 'published', 'archived'].includes(status)) {
      return NextResponse.json({ error: 'Invalid status value.' }, { status: 400 });
    }

    const prdVersion = await db.prdVersion.findUnique({
      where: { id },
      include: { project: { select: { workspaceId: true } } },
    });

    if (!prdVersion) {
      return NextResponse.json({ error: 'PRD version not found.' }, { status: 404 });
    }

    // Verify access
    const membership = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: prdVersion.project.workspaceId, userId } },
    });
    const workspace = await db.workspace.findUnique({ where: { id: prdVersion.project.workspaceId } });
    const isOwner = workspace?.ownerId === userId;

    if (!membership && !isOwner) {
      return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
    }
    if (membership && membership.role === 'viewer') {
      return NextResponse.json({ error: 'Viewers cannot edit PRD versions.' }, { status: 403 });
    }

    const updated = await db.prdVersion.update({
      where: { id },
      data: {
        ...(title !== undefined && { title }),
        ...(content !== undefined && { content }),
        ...(status && { status }),
      },
    });

    // Invalidate cache
    cache.delete(`prd_version:${id}`);

    return NextResponse.json({
      prdVersion: {
        id: updated.id,
        projectId: updated.projectId,
        version: updated.version,
        title: updated.title,
        content: updated.content,
        summary: updated.summary,
        techStack: updated.techStack ? JSON.parse(updated.techStack) : null,
        dbSchema: updated.dbSchema ? JSON.parse(updated.dbSchema) : null,
        erdData: updated.erdData ? JSON.parse(updated.erdData) : null,
        status: updated.status,
        createdAt: updated.createdAt,
      },
    });
  } catch (error) {
    console.error('Update PRD version error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}