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
    const workspaceId = searchParams.get('workspaceId');
    const period = searchParams.get('period') || 'week';

    if (!workspaceId) {
      return NextResponse.json({ error: 'workspaceId is required.' }, { status: 400 });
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