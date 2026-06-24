import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { randomBytes } from 'crypto';
import { requireAuth } from '@/lib/api-auth';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const userId = auth.userId;

    const { id: prdVersionId } = await params;

    // Verify PRD version exists and user has access
    const prdVersion = await db.prdVersion.findUnique({
      where: { id: prdVersionId },
      include: { project: { select: { workspaceId: true } } },
    });

    if (!prdVersion) {
      return NextResponse.json({ error: 'PRD version not found.' }, { status: 404 });
    }

    const membership = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: prdVersion.project.workspaceId, userId } },
    });
    const workspace = await db.workspace.findUnique({ where: { id: prdVersion.project.workspaceId } });
    const isOwner = workspace?.ownerId === userId;

    if (!membership && !isOwner) {
      return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
    }

    // Generate a secure random token
    const token = randomBytes(32).toString('hex');

    // Set expiration to 7 days from now
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const shareLink = await db.sharedPrdLink.create({
      data: {
        prdVersionId,
        token,
        expiresAt,
      },
    });

    return NextResponse.json({
      shareUrl: `/shared/${shareLink.token}`,
      expiresAt: shareLink.expiresAt,
    });
  } catch (error) {
    console.error('Share PRD error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}