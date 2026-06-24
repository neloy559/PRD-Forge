import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { rateLimiter, RATE_LIMITS } from '@/lib/rate-limit';
import { routeForTask, generateCompletion, estimateCostUsd } from '@/lib/ai/provider-router';
import { requireAuth } from '@/lib/api-auth';

// Lazy-load the SDK for streaming (avoids constructor type issues)
let zaiInstance: any = null;
async function getZai() {
  if (zaiInstance) return zaiInstance;
  try {
    const mod = await import('z-ai-web-dev-sdk');
    const ZAI: any = mod.default;
    const fsMod = await import('fs');
    const pathMod = await import('path');
    const osMod = await import('os');
    const configPaths = [
      pathMod.join(process.cwd(), '.z-ai-config'),
      pathMod.join(osMod.homedir(), '.z-ai-config'),
      '/etc/.z-ai-config',
    ];
    for (const fp of configPaths) {
      try {
        const raw = fsMod.readFileSync(fp, 'utf-8');
        const cfg = JSON.parse(raw);
        if (cfg.baseUrl && cfg.apiKey) {
          zaiInstance = new ZAI(cfg);
          return zaiInstance;
        }
      } catch { /* continue */ }
    }
  } catch { /* SDK unavailable */ }
  return null;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const { id: projectId } = await params;

    // Verify project access
    const project = await db.project.findUnique({ where: { id: projectId } });
    if (!project) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }

    const membership = await db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: project.workspaceId, userId: auth.userId } },
    });
    const workspace = await db.workspace.findUnique({ where: { id: project.workspaceId } });
    const isOwner = workspace?.ownerId === auth.userId;

    if (!membership && !isOwner) {
      return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
    }

    const messages = await db.conversation.findMany({
      where: { projectId },
      orderBy: { createdAt: 'asc' },
      select: { id: true, projectId: true, role: true, content: true, metadata: true, createdAt: true },
    });

    return NextResponse.json(messages);
  } catch (error) {
    console.error('Chat messages error:', error);
    return NextResponse.json({ error: 'Failed to fetch messages.' }, { status: 500 });
  }
}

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
    const url = new URL(request.url);
    const isStream = url.searchParams.get('stream') === 'true';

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

    // Build messages for AI
    const route = routeForTask('routine');
    const startTime = Date.now();

    const aiMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [];
    aiMessages.push({ role: 'system', content: systemPrompt });
    const reversed = recentConversations.reverse();
    for (const c of reversed) {
      aiMessages.push({ role: c.role as 'system' | 'user' | 'assistant', content: c.content });
    }
    aiMessages.push({ role: 'user', content: message });

    // ── Streaming path ──────────────────────────────────────────────────
    if (isStream) {
      return handleStreamResponse(projectId, userId, route, aiMessages, startTime);
    }

    // ── Non-streaming path (original) ───────────────────────────────────
    const result = await generateCompletion(route, {
      system: systemPrompt,
      prompt: '',
      messages: aiMessages.slice(1),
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

// ── Streaming handler ────────────────────────────────────────────────────

async function handleStreamResponse(
  projectId: string,
  userId: string,
  route: ReturnType<typeof routeForTask>,
  aiMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  startTime: number
) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let fullText = '';

      function sendSSE(data: object) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      }

      function sendError(errMsg: string) {
        sendSSE({ type: 'error', content: errMsg });
        controller.close();
      }

      try {
        // Attempt streaming via SDK
        const zai = await getZai();
        if (zai) {
          try {
            const body = await zai.chat.completions.create({
              model: route.model,
              messages: aiMessages,
              stream: true,
            } as any);

            // body should be a ReadableStream (Web Stream) from the SDK
            if (body && typeof body.getReader === 'function') {
              const reader = body.getReader();
              const decoder = new TextDecoder();
              let buffer = '';

              while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() || '';

                for (const line of lines) {
                  const trimmed = line.trim();
                  if (!trimmed || trimmed === 'data: [DONE]') continue;
                  if (!trimmed.startsWith('data: ')) continue;

                  try {
                    const parsed = JSON.parse(trimmed.slice(6));
                    const delta = parsed.choices?.[0]?.delta?.content;
                    if (delta) {
                      fullText += delta;
                      sendSSE({ type: 'token', content: delta });
                    }
                  } catch {
                    // Skip malformed SSE chunks
                  }
                }
              }
            } else {
              // SDK returned non-stream (fallback)
              const result = await generateCompletion(route, {
                prompt: '',
                messages: aiMessages.filter(m => m.role !== 'system'),
              });
              fullText = result.text;
              sendSSE({ type: 'token', content: fullText });
            }
          } catch (streamErr) {
            // Streaming failed, fall back to non-streaming
            console.warn('Streaming failed, falling back to non-streaming:', streamErr);
            const result = await generateCompletion(route, {
              prompt: '',
              messages: aiMessages.filter(m => m.role !== 'system'),
            });
            fullText = result.text;
            sendSSE({ type: 'token', content: fullText });
          }
        } else {
          // No SDK config, use generateCompletion
          const result = await generateCompletion(route, {
            prompt: '',
            messages: aiMessages.filter(m => m.role !== 'system'),
          });
          fullText = result.text;
          sendSSE({ type: 'token', content: fullText });
        }

        // Save the complete assistant message
        const assistantMessage = await db.conversation.create({
          data: { projectId, role: 'assistant', content: fullText },
        });

        const elapsedMs = Date.now() - startTime;

        // Track agent run (best-effort token counting for streaming)
        const estimatedCost = estimateCostUsd(route, 0, 0);
        await db.agentRun.create({
          data: {
            projectId,
            userId,
            agentType: 'intake_orchestrator',
            modelUsed: route.model,
            escalated: !route.isFreeTier,
            inputTokens: null,
            outputTokens: null,
            estimatedCostUsd: estimatedCost > 0 ? estimatedCost.toFixed(6) : null,
            completedAt: new Date(),
            status: 'completed',
          },
        });

        // Send done event with the saved message
        sendSSE({
          type: 'done',
          message: {
            id: assistantMessage.id,
            projectId: assistantMessage.projectId,
            role: assistantMessage.role,
            content: assistantMessage.content,
            createdAt: assistantMessage.createdAt,
          },
        });

        controller.close();
      } catch (error) {
        console.error('Stream error:', error);
        sendError('Failed to generate response. Please try again.');
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}