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
    let workspaceId = searchParams.get('workspaceId');
    const period = searchParams.get('period') || 'week';

    // Auto-resolve workspace if not provided
    if (!workspaceId) {
      const ownedWorkspace = await db.workspace.findFirst({
        where: { ownerId: userId },
        select: { id: true },
      });
      if (ownedWorkspace) {
        workspaceId = ownedWorkspace.id;
      } else {
        const membership = await db.workspaceMember.findFirst({
          where: { userId },
          select: { workspaceId: true },
        });
        if (membership) {
          workspaceId = membership.workspaceId;
        }
      }
    }

    if (!workspaceId) {
      // No workspace found, return empty stats
      return NextResponse.json({
        period,
        since: new Date(),
        workspaceId: null,
        totalRuns: 0,
        completedRuns: 0,
        failedRuns: 0,
        totalInputTokens: 0,
        totalOutputTokens: 0,
        totalEstimatedCostUsd: 0,
        stats: {
          totalCost: 0,
          totalInputTokens: 0,
          totalOutputTokens: 0,
          totalTokens: 0,
          runCount: 0,
          completedCount: 0,
          failedCount: 0,
          runningCount: 0,
          avgCostPerRun: 0,
          avgTokensPerRun: 0,
        },
        byAgentType: {},
      });
    }

    const rateResult = rateLimiter.check(`api:${userId}`, RATE_LIMITS.GENERAL_API.limit, RATE_LIMITS.GENERAL_API.windowMs);
    if (!rateResult.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rateResult.retryAfterMs ?? 60000) / 1000)) } }
      );
    }

    // Verify workspace access
    const membership = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    const workspace = await db.workspace.findUnique({ where: { id: workspaceId } });
    if (!membership && workspace?.ownerId !== userId) {
      return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
    }

    // Calculate time window
    const now = new Date();
    let since: Date;
    switch (period) {
      case 'day':
        since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case 'month':
        since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case 'week':
      default:
        since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
    }

    // Get all agent runs in the workspace's projects within the period
    const runs = await db.agentRun.findMany({
      where: {
        project: { workspaceId },
        startedAt: { gte: since },
      },
      select: {
        agentType: true,
        modelUsed: true,
        escalated: true,
        inputTokens: true,
        outputTokens: true,
        estimatedCostUsd: true,
        status: true,
      },
    });

    // Aggregate stats
    let totalCost = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let completedCount = 0;
    let failedCount = 0;
    let runningCount = 0;

    const byAgentType: Record<string, { count: number; cost: number; inputTokens: number; outputTokens: number }> = {};

    for (const run of runs) {
      const cost = run.estimatedCostUsd ? parseFloat(run.estimatedCostUsd) : 0;
      const inputT = run.inputTokens ?? 0;
      const outputT = run.outputTokens ?? 0;

      totalCost += cost;
      totalInputTokens += inputT;
      totalOutputTokens += outputT;

      if (run.status === 'completed') completedCount++;
      else if (run.status === 'failed') failedCount++;
      else if (run.status === 'running') runningCount++;

      if (!byAgentType[run.agentType]) {
        byAgentType[run.agentType] = { count: 0, cost: 0, inputTokens: 0, outputTokens: 0 };
      }
      byAgentType[run.agentType].count++;
      byAgentType[run.agentType].cost += cost;
      byAgentType[run.agentType].inputTokens += inputT;
      byAgentType[run.agentType].outputTokens += outputT;
    }

    return NextResponse.json({
      period,
      since,
      workspaceId,
      // Legacy format (what the frontend dashboard expects)
      totalRuns: runs.length,
      completedRuns: completedCount,
      failedRuns: failedCount,
      totalInputTokens,
      totalOutputTokens,
      totalEstimatedCostUsd: totalCost,
      // New structured format
      stats: {
        totalCost,
        totalInputTokens,
        totalOutputTokens,
        totalTokens: totalInputTokens + totalOutputTokens,
        runCount: runs.length,
        completedCount,
        failedCount,
        runningCount,
        avgCostPerRun: runs.length > 0 ? totalCost / runs.length : 0,
        avgTokensPerRun: runs.length > 0 ? (totalInputTokens + totalOutputTokens) / runs.length : 0,
      },
      byAgentType,
    });
  } catch (error) {
    console.error('Agent run stats error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}