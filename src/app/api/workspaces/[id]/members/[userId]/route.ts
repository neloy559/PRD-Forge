import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { rateLimiter, RATE_LIMITS } from '@/lib/rate-limit';
import { requireAuth } from '@/lib/api-auth';

export async function PATCH(request: NextRequest, { params }: { params: { id: string; userId: string } }) {
  try {
    const auth = await requireAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const userId = auth.userId;
    const workspaceId = params.id;
    const targetUserId = params.userId;

    const rateResult = rateLimiter.check(`api:${userId}`, RATE_LIMITS.GENERAL_API.limit, RATE_LIMITS.GENERAL_API.windowMs);
    if (!rateResult.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rateResult.retryAfterMs ?? 60000) / 1000)) } }
      );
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

    // Check if the target user is a member
    const targetMembership = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
    });

    if (!targetMembership) {
      return NextResponse.json({ error: 'User is not a member of this workspace.' }, { status: 404 });
    }

    // Only owners can change roles
    if (membership.role !== 'owner') {
      return NextResponse.json({ error: 'Only workspace owners can change member roles.' }, { status: 403 });
    }

    // Prevent changing the owner's role
    if (targetMembership.role === 'owner') {
      return NextResponse.json({ error: 'Cannot change the owner\'s role.' }, { status: 400 });
    }

    const body = await request.json();
    const { role } = body;

    if (!role || !['editor', 'viewer'].includes(role)) {
      return NextResponse.json({ error: 'Invalid role. Must be editor or viewer.' }, { status: 400 });
    }

    const updatedMembership = await db.workspaceMember.update({
      where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
      data: { role },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });

    return NextResponse.json({
      member: {
        id: updatedMembership.user.id,
        name: updatedMembership.user.name,
        email: updatedMembership.user.email,
        avatarUrl: updatedMembership.user.avatarUrl,
        role: updatedMembership.role,
        joinedAt: updatedMembership.joinedAt,
      },
    });
  } catch (error) {
    console.error('Update workspace member error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string; userId: string } }) {
  try {
    const auth = await requireAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const userId = auth.userId;
    const workspaceId = params.id;
    const targetUserId = params.userId;

    const rateResult = rateLimiter.check(`api:${userId}`, RATE_LIMITS.GENERAL_API.limit, RATE_LIMITS.GENERAL_API.windowMs);
    if (!rateResult.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rateResult.retryAfterMs ?? 60000) / 1000)) } }
      );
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

    // Check if the target user is a member
    const targetMembership = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
    });

    if (!targetMembership) {
      return NextResponse.json({ error: 'User is not a member of this workspace.' }, { status: 404 });
    }

    // Prevent removing the owner
    if (targetMembership.role === 'owner') {
      return NextResponse.json({ error: 'Cannot remove the workspace owner.' }, { status: 400 });
    }

    // Remove the membership
    await db.workspaceMember.delete({
      where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
    });

    return NextResponse.json({ message: 'Member removed successfully.' });
  } catch (error) {
    console.error('Remove workspace member error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}