import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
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

    const project = await db.project.findUnique({
      where: { id },
      include: {
        workspace: { select: { id: true, name: true, slug: true } },
        conversations: {
          orderBy: { createdAt: 'asc' },
          select: { id: true, role: true, content: true, metadata: true, createdAt: true },
        },
        prdVersions: {
          orderBy: { version: 'desc' },
          select: {
            id: true, version: true, title: true, summary: true,
            techStack: true, dbSchema: true, erdData: true, status: true, createdAt: true,
          },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }

    // Check access: user must be a member or owner of the workspace
    const membership = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: project.workspaceId, userId } },
    });
    const isOwner = project.workspace.ownerId === userId;

    if (!membership && !isOwner) {
      return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
    }

    // Parse JSON fields
    const prdVersions = project.prdVersions.map((v) => ({
      ...v,
      techStack: v.techStack ? JSON.parse(v.techStack) : null,
      dbSchema: v.dbSchema ? JSON.parse(v.dbSchema) : null,
      erdData: v.erdData ? JSON.parse(v.erdData) : null,
    }));

    return NextResponse.json({
      project: {
        ...project,
        prdVersions,
      },
    });
  } catch (error) {
    console.error('Get project error:', error);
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
    const { name, description, mode, status } = body;

    // Validate status values
    if (status && !['draft', 'active', 'archived'].includes(status)) {
      return NextResponse.json({ error: 'Invalid status value.' }, { status: 400 });
    }
    if (mode && !['non-coder', 'developer'].includes(mode)) {
      return NextResponse.json({ error: 'Invalid mode value.' }, { status: 400 });
    }

    const project = await db.project.findUnique({ where: { id } });
    if (!project) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }

    // Check access
    const membership = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: project.workspaceId, userId } },
    });
    const workspace = await db.workspace.findUnique({ where: { id: project.workspaceId } });
    const isOwner = workspace?.ownerId === userId;

    if (!membership && !isOwner) {
      return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
    }
    if (membership && membership.role === 'viewer') {
      return NextResponse.json({ error: 'Viewers cannot edit projects.' }, { status: 403 });
    }

    const updated = await db.project.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(description !== undefined && { description }),
        ...(mode && { mode }),
        ...(status && { status }),
      },
    });

    return NextResponse.json({ project: updated });
  } catch (error) {
    console.error('Update project error:', error);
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

    const project = await db.project.findUnique({ where: { id } });
    if (!project) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }

    // Check access - only owners and editors can delete
    const membership = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: project.workspaceId, userId } },
    });
    const workspace = await db.workspace.findUnique({ where: { id: project.workspaceId } });
    const isOwner = workspace?.ownerId === userId;

    if (!membership && !isOwner) {
      return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
    }
    if (membership && membership.role === 'viewer') {
      return NextResponse.json({ error: 'Viewers cannot delete projects.' }, { status: 403 });
    }

    await db.project.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete project error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}