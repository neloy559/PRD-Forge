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

    const { id: projectId } = await params;

    // Verify project exists and user has access
    const project = await db.project.findUnique({ where: { id: projectId } });
    if (!project) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }

    const membership = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: project.workspaceId, userId } },
    });
    const workspace = await db.workspace.findUnique({ where: { id: project.workspaceId } });
    const isOwner = workspace?.ownerId === userId;

    if (!membership && !isOwner) {
      return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
    }

    const conversations = await db.conversation.findMany({
      where: { projectId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        role: true,
        content: true,
        metadata: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      conversations: conversations.map((c) => ({
        ...c,
        metadata: c.metadata ? JSON.parse(c.metadata) : null,
      })),
    });
  } catch (error) {
    console.error('List conversations error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}