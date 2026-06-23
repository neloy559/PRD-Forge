# Task 4 — API Routes Build Record

## Agent: API Builder
## Status: ✅ Complete

## Files Created (18 route files)

### Auth Routes (5)
1. `src/app/api/auth/register/route.ts` — POST user registration with workspace creation, rate limit 3/hr/IP
2. `src/app/api/auth/login/route.ts` — POST login with credential verification, rate limit 5/15min per IP+email
3. `src/app/api/auth/refresh/route.ts` — POST refresh token rotation with theft detection
4. `src/app/api/auth/logout/route.ts` — POST single token revocation
5. `src/app/api/auth/logout-all/route.ts` — POST all user tokens revocation (requires Bearer)

### Project Routes (4)
6. `src/app/api/projects/route.ts` — GET list (with latest PRD info) + POST create
7. `src/app/api/projects/[id]/route.ts` — GET (with conversations+PRD) + PATCH + DELETE
8. `src/app/api/projects/[id]/conversations/route.ts` — GET all conversations ordered by time
9. `src/app/api/projects/[id]/chat/route.ts` — POST AI chat with context, agent run tracking
10. `src/app/api/projects/[id]/generate-prd/route.ts` — POST full PRD pipeline (4 AI calls sequential)

### PRD Routes (3)
11. `src/app/api/projects/[id]/prd-versions/route.ts` — GET list all versions for a project
12. `src/app/api/prd-versions/[id]/route.ts` — GET (cached) + PATCH (invalidates cache)
13. `src/app/api/prd-versions/[id]/share/route.ts` — POST create share link with 7-day expiry

### Skill Routes (3)
14. `src/app/api/skills/route.ts` — GET list (global + workspace) + POST create (with tool allowlist validation)
15. `src/app/api/skills/[id]/route.ts` — PATCH update + DELETE soft-delete
16. `src/app/api/skills/reload/route.ts` — POST reload from skills/global/*.skill.json (admin only)

### Agent Run Routes (2)
17. `src/app/api/agent-runs/route.ts` — GET list with aggregated cost/tokens stats
18. `src/app/api/agent-runs/stats/route.ts` — GET aggregated stats by agent type, with day/week/month periods

## Key Implementation Details

### Auth System
- Token rotation on refresh with theft detection (revoked token = revoke ALL)
- Refresh token in httpOnly Secure SameSite=Strict cookie (30-day max-age)
- User data cached in memory for 5 minutes
- Rate limiting on all auth endpoints

### AI Integration
- Uses Vercel AI SDK `generateText()` with provider-router for model selection
- Chat: routine (flash) model, generate-prd: complex (flagship) for PRD composition
- All AI calls tracked as AgentRun records with token counts and cost estimates
- Conversation history included as context for AI calls
- PRD generation pipeline: tech stack → DB schema → ERD data → full PRD → summary (5 sequential AI calls)

### Data Layer
- All auth-protected routes read `x-user-id` from middleware-injected headers
- Workspace access checked via WorkspaceMember OR owner relationship
- Role-based permissions (viewers can't create/edit/delete)
- PRD versions cached for 24 hours, invalidated on updates
- JSON fields (techStack, dbSchema, erdData, metadata, allowedTools) properly serialized/deserialized

### Validation
- Email format regex, password min 8 chars
- allowedTools validated against known allowlist
- promptModule max 8000 chars
- Status/mode enums validated
- Slug uniqueness checked on create and update

## Lint Status: ✅ Clean (0 errors, 0 warnings)