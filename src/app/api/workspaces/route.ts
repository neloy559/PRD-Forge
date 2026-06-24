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
      select: { workspaceId: true, role: true },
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
      return NextResponse.json({ workspaces: [] });
    }

    const workspaces = await db.workspace.findMany({
      where: { id: { in: allWorkspaceIds } },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { projects: true, members: true } },
        owner: { select: { id: true, name: true, email: true } },
        members: {
          where: { userId },
          select: { role: true },
        },
      },
    });

    return NextResponse.json({
      workspaces: workspaces.map((w) => {
        const memberRole = w.members[0]?.role;
        const isOwner = w.ownerId === userId;
        return {
          id: w.id,
          name: w.name,
          slug: w.slug,
          description: w.description,
          ownerId: w.ownerId,
          owner: w.owner,
          createdAt: w.createdAt,
          updatedAt: w.updatedAt,
          projectCount: w._count.projects,
          memberCount: w._count.members,
          userRole: isOwner ? 'owner' : memberRole || 'member',
        };
      }),
    });
  } catch (error) {
    console.error('List workspaces error:', error);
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
    const { name, description } = body;

    if (!name) {
      return NextResponse.json({ error: 'name is required.' }, { status: 400 });
    }

    // Generate slug from name
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .substring(0, 50);

    // Check if slug already exists for this user
    const existingSlug = await db.workspace.findFirst({
      where: { slug, ownerId: userId },
    });

    const finalSlug = existingSlug ? `${slug}-${Date.now().toString(36)}` : slug;

    const workspace = await db.workspace.create({
      data: {
        name,
        slug: finalSlug,
        description: description || null,
        ownerId: userId,
      },
      include: {
        owner: { select: { id: true, name: true, email: true } },
      },
    });

    // Create owner as member
    await db.workspaceMember.create({
      data: {
        workspaceId: workspace.id,
        userId,
        role: 'owner',
      },
    });

    return NextResponse.json({ workspace }, { status: 201 });
  } catch (error) {
    console.error('Create workspace error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}