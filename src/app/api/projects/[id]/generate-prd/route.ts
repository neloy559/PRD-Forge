import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { rateLimiter, RATE_LIMITS } from '@/lib/rate-limit';
import { routeForTask, generateCompletion, estimateCostUsd } from '@/lib/ai/provider-router';
import { cache } from '@/lib/cache';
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
    const { userRequest } = body;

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

    // If userRequest provided, save as conversation
    if (userRequest) {
      await db.conversation.create({
        data: { projectId, role: 'user', content: userRequest },
      });
    }

    // Gather conversation history
    const conversations = await db.conversation.findMany({
      where: { projectId },
      orderBy: { createdAt: 'asc' },
      select: { role: true, content: true },
    });

    const contextSummary = conversations
      .map((c) => `${c.role}: ${c.content}`)
      .join('\n\n');

    // Get latest version number
    const latestVersion = await db.prdVersion.findFirst({
      where: { projectId },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const nextVersion = (latestVersion?.version ?? 0) + 1;

    // ─── Step 1: Tech Stack ───
    const stackRun = await db.agentRun.create({
      data: { projectId, userId, agentType: 'stack_advisor', modelUsed: 'glm-4-flash', status: 'running' },
    });

    const stackRoute = routeForTask('routine');
    const stackResult = await generateCompletion(stackRoute, {
      system: `You are a senior technical architect. Recommend a technology stack. Return ONLY valid JSON (no markdown fences):
{"frontend": [{"name": "...", "reason": "..."}], "backend": [{"name": "...", "reason": "..."}], "database": [{"name": "...", "reason": "..."}], "infrastructure": [{"name": "...", "reason": "..."}], "overallRecommendation": "..."}`,
      prompt: `Project: ${project.name}\nMode: ${project.mode}\nDescription: ${project.description || 'No description'}\n\nConversation:\n${contextSummary}`,
    });

    let techStack: Record<string, unknown>;
    try { techStack = JSON.parse(stackResult.text); } catch { techStack = { raw: stackResult.text }; }

    await db.agentRun.update({
      where: { id: stackRun.id },
      data: {
        status: 'completed', completedAt: new Date(),
        inputTokens: stackResult.usage?.promptTokens ?? null,
        outputTokens: stackResult.usage?.completionTokens ?? null,
        estimatedCostUsd: estimateCostUsd(stackRoute, stackResult.usage?.promptTokens ?? 0, stackResult.usage?.completionTokens ?? 0).toFixed(6),
      },
    });

    // ─── Step 2: DB Schema ───
    const schemaRun = await db.agentRun.create({
      data: { projectId, userId, agentType: 'schema_architect', modelUsed: 'glm-4-flash', status: 'running' },
    });

    const schemaRoute = routeForTask('routine');
    const schemaResult = await generateCompletion(schemaRoute, {
      system: `You are a database architect. Design a schema. Return ONLY valid JSON (no markdown fences):
{"tables": [{"name": "...", "columns": [{"name": "...", "type": "...", "nullable": false, "primaryKey": false, "description": "..."}], "description": "..."}], "relationships": [{"from": "...", "to": "...", "type": "one-to-many", "description": "..."}]}`,
      prompt: `Project: ${project.name}\nTech stack: ${JSON.stringify(techStack)}\n\nConversation:\n${contextSummary}`,
    });

    let dbSchema: Record<string, unknown>;
    try { dbSchema = JSON.parse(schemaResult.text); } catch { dbSchema = { raw: schemaResult.text }; }

    await db.agentRun.update({
      where: { id: schemaRun.id },
      data: {
        status: 'completed', completedAt: new Date(),
        inputTokens: schemaResult.usage?.promptTokens ?? null,
        outputTokens: schemaResult.usage?.completionTokens ?? null,
        estimatedCostUsd: estimateCostUsd(schemaRoute, schemaResult.usage?.promptTokens ?? 0, schemaResult.usage?.completionTokens ?? 0).toFixed(6),
      },
    });

    // ─── Step 3: ERD Data ───
    let erdData: Record<string, unknown> | null = null;
    if (dbSchema.tables && Array.isArray(dbSchema.tables)) {
      erdData = {
        nodes: (dbSchema.tables as Array<{ name: string; columns: Array<{ name: string; type: string; primaryKey?: boolean }> }>).map((t) => ({
          id: t.name.toLowerCase(), label: t.name,
          columns: t.columns.map((c) => ({ name: c.name, type: c.type, isPrimary: c.primaryKey || false })),
        })),
        edges: (dbSchema.relationships as Array<{ from: string; to: string; type: string }> | undefined)?.map((r, i) => ({
          id: `rel-${i}`, source: r.from.toLowerCase(), target: r.to.toLowerCase(), label: r.type,
        })) || [],
      };
    }

    // ─── Step 4: Compose PRD ───
    const prdRun = await db.agentRun.create({
      data: { projectId, userId, agentType: 'prd_composer', modelUsed: 'glm-4-flash', status: 'running' },
    });

    const prdRoute = routeForTask('complex');
    const prdResult = await generateCompletion(prdRoute, {
      system: `You are an expert Product Manager. Write a comprehensive PRD in Markdown.

MUST include:
1. **Overview** — Project summary
2. **Target Users** — Who will use this
3. **User Stories** — Key stories with acceptance criteria
4. **Functional Requirements** — Detailed features
5. **Non-Functional Requirements** — Performance, security, scalability
6. **Technical Architecture** — With tech stack
7. **Database Design** — Key entities
8. **API Endpoints** — Proposed structure
9. **Milestones & Timeline** — Phased plan
10. **Risks & Mitigations**

Be specific and actionable.`,
      prompt: `Project: ${project.name}\nMode: ${project.mode}\nDescription: ${project.description || 'None'}\n\nConversation:\n${contextSummary}\n\nTech Stack:\n${JSON.stringify(techStack, null, 2)}\n\nDB Schema:\n${JSON.stringify(dbSchema, null, 2)}`,
    });

    const prdContent = prdResult.text;

    // Summary
    const summaryRoute = routeForTask('routine');
    const summaryResult = await generateCompletion(summaryRoute, {
      system: 'Write a 2-3 sentence summary of this PRD. Be concise.',
      prompt: prdContent,
    });

    await db.agentRun.update({
      where: { id: prdRun.id },
      data: {
        status: 'completed', completedAt: new Date(),
        inputTokens: prdResult.usage?.promptTokens ?? null,
        outputTokens: prdResult.usage?.completionTokens ?? null,
        estimatedCostUsd: estimateCostUsd(prdRoute, prdResult.usage?.promptTokens ?? 0, prdResult.usage?.completionTokens ?? 0).toFixed(6),
      },
    });

    // ─── Step 5: Save PRD Version ───
    const prdVersion = await db.prdVersion.create({
      data: {
        projectId, version: nextVersion,
        title: `PRD v${nextVersion} — ${project.name}`,
        content: prdContent,
        summary: summaryResult.text,
        techStack: JSON.stringify(techStack),
        dbSchema: JSON.stringify(dbSchema),
        erdData: erdData ? JSON.stringify(erdData) : null,
        status: 'draft',
      },
    });

    await db.conversation.create({
      data: {
        projectId, role: 'assistant',
        content: `I've generated PRD version ${nextVersion} for "${project.name}". It includes tech stack recommendations, database schema, and comprehensive requirements. Review it in the PRD Document tab.`,
        metadata: JSON.stringify({ prdVersionId: prdVersion.id, version: nextVersion }),
      },
    });

    cache.set(`prd_version:${prdVersion.id}`, {
      id: prdVersion.id, projectId: prdVersion.projectId,
      version: prdVersion.version, title: prdVersion.title,
      content: prdContent, summary: summaryResult.text,
      techStack, dbSchema, erdData,
      status: prdVersion.status, createdAt: prdVersion.createdAt,
    }, 24 * 60 * 60 * 1000);

    return NextResponse.json({
      prdVersion: {
        id: prdVersion.id, version: prdVersion.version,
        title: prdVersion.title, content: prdContent,
        summary: summaryResult.text, techStack, dbSchema, erdData,
        status: prdVersion.status, createdAt: prdVersion.createdAt,
      },
    });
  } catch (error) {
    console.error('Generate PRD error:', error);
    return NextResponse.json({ error: 'Failed to generate PRD. Please try again.' }, { status: 500 });
  }
}