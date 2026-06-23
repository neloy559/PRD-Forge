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
    const projectId = searchParams.get('projectId');
    const workspaceId = searchParams.get('workspaceId');

    const rateResult = rateLimiter.check(`api:${userId}`, RATE_LIMITS.GENERAL_API.limit, RATE_LIMITS.GENERAL_API.windowMs);
    if (!rateResult.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rateResult.retryAfterMs ?? 60000) / 1000)) } }
      );
    }

    // Build project filter based on user access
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

    const whereClause: Record<string, unknown> = {};

    if (projectId) {
      // Verify the project belongs to an accessible workspace
      const project = await db.project.findUnique({
        where: { id: projectId },
        select: { workspaceId: true },
      });
      if (!project || !allWorkspaceIds.includes(project.workspaceId)) {
        return NextResponse.json({ error: 'Project not found or access denied.' }, { status: 403 });
      }
      whereClause.projectId = projectId;
    } else if (workspaceId) {
      if (!allWorkspaceIds.includes(workspaceId)) {
        return NextResponse.json({ error: 'Workspace not found or access denied.' }, { status: 403 });
      }
      whereClause.project = { workspaceId };
    } else {
      // All accessible projects
      whereClause.project = { workspaceId: { in: allWorkspaceIds } };
    }

    const runs = await db.agentRun.findMany({
      where: whereClause,
      orderBy: { startedAt: 'desc' },
      take: 100,
      select: {
        id: true,
        projectId: true,
        agentType: true,
        modelUsed: true,
        escalated: true,
        skillsApplied: true,
        inputTokens: true,
        outputTokens: true,
        estimatedCostUsd: true,
        startedAt: true,
        completedAt: true,
        status: true,
        errorMessage: true,
        project: { select: { name: true } },
      },
    });

    // Compute aggregated stats
    let totalCost = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;

    for (const run of runs) {
      totalInputTokens += run.inputTokens ?? 0;
      totalOutputTokens += run.outputTokens ?? 0;
      totalCost += run.estimatedCostUsd ? parseFloat(run.estimatedCostUsd) : 0;
    }

    return NextResponse.json({
      agentRuns: runs.map((r) => ({
        ...r,
        skillsApplied: r.skillsApplied ? JSON.parse(r.skillsApplied) : null,
        estimatedCostUsd: r.estimatedCostUsd ? parseFloat(r.estimatedCostUsd) : 0,
      })),
      stats: {
        totalCost,
        totalInputTokens,
        totalOutputTokens,
        totalTokens: totalInputTokens + totalOutputTokens,
        runCount: runs.length,
      },
    });
  } catch (error) {
    console.error('List agent runs error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}