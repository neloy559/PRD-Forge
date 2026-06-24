import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { rateLimiter, RATE_LIMITS } from '@/lib/rate-limit';
import { requireAuth } from '@/lib/api-auth';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = await requireAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const userId = auth.userId;
    const workspaceId = params.id;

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

    const members = await db.workspaceMember.findMany({
      where: { workspaceId },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
      orderBy: { joinedAt: 'asc' },
    });

    return NextResponse.json({
      members: members.map((m) => ({
        id: m.user.id,
        name: m.user.name,
        email: m.user.email,
        avatarUrl: m.user.avatarUrl,
        role: m.role,
        joinedAt: m.joinedAt,
      })),
    });
  } catch (error) {
    console.error('List workspace members error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = await requireAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const userId = auth.userId;
    const workspaceId = params.id;

    const rateResult = rateLimiter.check(`api:${userId}`, RATE_LIMITS.GENERAL_API.limit, RATE_LIMITS.GENERAL_API.windowMs);
    if (!rateResult.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rateResult.retryAfterMs ?? 60000) / 1000)) } }
      );
    }

    // Only owners can add members
    const workspace = await db.workspace.findUnique({ where: { id: workspaceId } });
    if (!workspace || workspace.ownerId !== userId) {
      return NextResponse.json({ error: 'Access denied. Only workspace owners can add members.' }, { status: 403 });
    }

    const body = await request.json();
    const { userId: memberUserId, role = 'viewer' } = body;

    if (!memberUserId) {
      return NextResponse.json({ error: 'userId is required.' }, { status: 400 });
    }

    if (!['owner', 'editor', 'viewer'].includes(role)) {
      return NextResponse.json({ error: 'Invalid role. Must be owner, editor, or viewer.' }, { status: 400 });
    }

    // Check if the user is already a member
    const existingMembership = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: memberUserId } },
    });

    if (existingMembership) {
      return NextResponse.json(
        { error: 'User is already a member of this workspace.' },
        { status: 409 }
      );
    }

    // Check if the user exists
    const user = await db.user.findUnique({ where: { id: memberUserId } });
    if (!user) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    // Create the membership
    const membership = await db.workspaceMember.create({
      data: {
        workspaceId,
        userId: memberUserId,
        role,
      },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });

    return NextResponse.json({
      member: {
        id: membership.user.id,
        name: membership.user.name,
        email: membership.user.email,
        avatarUrl: membership.user.avatarUrl,
        role: membership.role,
        joinedAt: membership.joinedAt,
      },
    }, { status: 201 });
  } catch (error) {
    console.error('Add workspace member error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}