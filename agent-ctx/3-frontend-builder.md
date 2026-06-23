# Task ID: 3 — Build COMPLETE Frontend for PRD Forge

## Agent: Frontend Builder

## Summary
Built the entire PRD Forge frontend as a single-page application (SPA) with client-side routing. The page compiles and renders successfully (GET / 200). All ESLint checks pass cleanly.

## Files Created/Modified

### 1. `src/components/theme-provider.tsx` (NEW)
- Thin `ThemeProvider` wrapper around `next-themes`'s `NextThemesProvider`
- Marked `'use client'` for use in client component tree

### 2. `src/components/providers.tsx` (NEW)
- Client component that wraps children with both `QueryClientProvider` (TanStack Query) and `ThemeProvider`
- `QueryClient` configured with 30s stale time, 1 retry, no refetch on window focus
- Theme defaults to `system` with class-based attribute switching

### 3. `src/app/globals.css` (MODIFIED)
- Replaced default shadcn neutral theme with warm/neutral color scheme
- Light mode: warm off-white backgrounds (`oklch(0.995 0.002 90)`), dark text, amber ring colors
- Dark mode: dark warm backgrounds (`oklch(0.155 0.01 60)`), light text, amber accents
- Added `.custom-scrollbar` class with styled thin scrollbars (light and dark)
- Added `.gradient-text` utility with amber gradient (`58° → 70° → 84°` in oklch)
- Added `.markdown-content` comprehensive typography styles (headings, lists, code, blockquotes, tables, links)
- Added `.typing-dot-1/2/3` keyframe animations for chat typing indicator

### 4. `src/app/layout.tsx` (MODIFIED)
- Updated metadata for PRD Forge (title, description, keywords, OG)
- Replaced inline `Toaster` with `Providers` wrapper (client component)
- Server component stays clean — no `useState` warning

### 5. `src/lib/api.ts` (NEW)
- Fully typed API client with request/response types matching Prisma schema
- `apiFetch<T>()` generic helper: auto-injects Bearer token, handles 401 (auto-refresh + retry), handles 429 (rate limit toast)
- `authApi`: register, login, refresh, logout, logoutAll
- `projectsApi`: list, create, get, update, delete
- `chatApi`: send, getMessages, generatePrd
- `prdApi`: versions, getVersion, updateVersion, share
- `skillsApi`: list, create, update, delete, reload
- `agentRunsApi`: list, stats
- `workspacesApi`: list, create
- All functions return typed responses, errors include `ApiError` type

### 6. `src/app/page.tsx` (COMPLETE REWRITE — ~1200 lines)
Complete SPA with client-side routing via `AppView` state:

**Auth Flow:**
- On mount: calls `/api/auth/refresh` to check session
- Success → shows dashboard; Failure → shows landing page
- `useEffect` redirects authenticated users away from auth views

**Views Built:**
- **LandingPage**: Hero with gradient text, 4 feature cards (Brain/Layers/GitBranch/Cpu), 3-step "How it Works", CTA section, sticky footer, theme toggle
- **LoginPage**: Email + password form with validation, show/hide password toggle, loading state, link to register
- **RegisterPage**: Name + email + password + confirm password with validation (8-char min, match check), loading state, link to login
- **DashboardView**: Stats cards (Total Projects, Active PRDs, AI Runs, Completion Rate), recent projects grid, empty state, "New Project" button
- **ProjectDetailView**: Back button, project header with mode/status badges, 4-tab layout (Chat | PRD Document | Versions | Settings)
  - **ChatTab**: Scrollable message list, user messages right-aligned (amber), assistant left-aligned (muted with bot avatar), typing indicator (3 animated dots), auto-growing textarea, "Generate PRD" CTA after 2+ user messages
  - **PrdTab**: PRD version header with share button, tech stack cards (parsed JSON), DB schema table, ERD visualization placeholder, full markdown rendered via `react-markdown`
  - **VersionsTab**: Version list sorted by version number, click to expand content, status badges, compare hint
  - **ProjectSettingsTab**: Edit name/description/mode, save with mutation, delete with AlertDialog confirmation
- **SkillsView**: Skills grid with active/inactive toggles, install dialog, reload button, skill detail expandable panel (promptModule, allowedTools, configSchema)
- **AppSettingsView**: Profile card, theme picker (light/dark/system), sign out button

**Layout Shell (Authenticated):**
- Desktop: Fixed 256px sidebar with logo, nav items, user info, sign out
- Mobile: Sheet/drawer sidebar triggered by hamburger menu, sticky mobile header
- `AnimatePresence` + `motion.div` page transitions (fade + slide)
- Loading skeleton states for all async data

## Dev Log Status
- ✅ Page compiles: `✓ Compiled in 157ms`
- ✅ Page serves: `GET / 200 in 822ms`
- ✅ ESLint: No errors (0 issues)
- ⚠️ Pre-existing: `crypto` module in Edge Runtime warning from `src/middleware.ts` (Task 0 artifact)
- ⚠️ Expected: `POST /api/auth/refresh 401` (no API routes yet — Task 4 will build them)