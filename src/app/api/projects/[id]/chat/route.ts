import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { rateLimiter, RATE_LIMITS } from '@/lib/rate-limit';
import { routeForTask, generateCompletion, estimateCostUsd } from '@/lib/ai/provider-router';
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

    const { id: projectId } = await params;
    const body = await request.json();
    const { message, mode } = body;

    if (!message) {
      return NextResponse.json({ error: 'Message is required.' }, { status: 400 });
    }

    // Rate limit AI invocations
    const rateResult = rateLimiter.check(
      `ai:${userId}`,
      RATE_LIMITS.AI_INVOCATION.limit,
      RATE_LIMITS.AI_INVOCATION.windowMs
    );
    if (!rateResult.allowed) {
      return NextResponse.json(
        { error: 'AI invocation rate limit exceeded.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rateResult.retryAfterMs ?? 3600000) / 1000)) } }
      );
    }

    // Verify project access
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

    // Get conversation history for context
    const recentConversations = await db.conversation.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { role: true, content: true },
    });

    // Build context-aware system prompt
    const effectiveMode = mode || project.mode;
    const systemPrompt = effectiveMode === 'developer'
      ? `You are an expert technical PRD assistant helping a developer define product requirements. Be precise, reference specific technologies, and provide structured, actionable output. The project is: "${project.name}"${project.description ? ` - ${project.description}` : ''}. Respond concisely and technically.`
      : `You are a friendly PRD assistant helping a non-technical user define their product idea. Ask clarifying questions, use simple language, and guide them through defining requirements. The project is: "${project.name}"${project.description ? ` - ${project.description}` : ''}. Be conversational and encouraging.`;

    // Save user message
    const userMessage = await db.conversation.create({
      data: { projectId, role: 'user', content: message },
    });

    // Call AI
    const route = routeForTask('routine');
    const startTime = Date.now();

    const messages = recentConversations
      .reverse()
      .map((c) => ({ role: c.role, content: c.content }));
    messages.push({ role: 'user', content: message });

    const result = await generateCompletion(route, {
      system: systemPrompt,
      messages,
    });
    const elapsedMs = Date.now() - startTime;

    // Save assistant response
    const assistantMessage = await db.conversation.create({
      data: { projectId, role: 'assistant', content: result.text },
    });

    // Track agent run
    const estimatedCost = estimateCostUsd(route, result.usage?.promptTokens ?? 0, result.usage?.completionTokens ?? 0);
    await db.agentRun.create({
      data: {
        projectId,
        userId,
        agentType: 'intake_orchestrator',
        modelUsed: route.model,
        escalated: !route.isFreeTier,
        inputTokens: result.usage?.promptTokens ?? null,
        outputTokens: result.usage?.completionTokens ?? null,
        estimatedCostUsd: estimatedCost > 0 ? estimatedCost.toFixed(6) : null,
        completedAt: new Date(),
        status: 'completed',
      },
    });

    return NextResponse.json({
      userMessage: {
        id: userMessage.id,
        role: userMessage.role,
        content: userMessage.content,
        createdAt: userMessage.createdAt,
      },
      assistantMessage: {
        id: assistantMessage.id,
        role: assistantMessage.role,
        content: assistantMessage.content,
        createdAt: assistantMessage.createdAt,
      },
      metadata: {
        modelUsed: route.model,
        estimatedCostUsd: estimatedCost,
        elapsedMs,
      },
    });
  } catch (error) {
    console.error('Chat error:', error);
    return NextResponse.json({ error: 'Failed to generate response. Please try again.' }, { status: 500 });
  }
}