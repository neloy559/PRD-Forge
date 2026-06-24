import { useAuthStore } from '@/store/auth-store';
import { toast } from 'sonner';

// ─── Types ────────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  name: string | null;
  role: string;
  avatarUrl?: string | null;
}

export interface AuthResponse {
  user: User;
  workspace: Workspace | null;
  accessToken: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description?: string;
  ownerId: string;
  createdAt: string;
}

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  description?: string;
  mode: 'non-coder' | 'developer';
  status: 'draft' | 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface ConversationMessage {
  id: string;
  projectId: string;
  role: 'user' | 'assistant';
  content: string;
  metadata?: string | null;
  createdAt: string;
}

export interface PrdVersion {
  id: string;
  projectId: string;
  version: number;
  title: string;
  content: string;
  summary?: string;
  techStack?: string;
  dbSchema?: string;
  erdData?: string;
  status: 'draft' | 'published' | 'archived';
  createdAt: string;
}

export interface SharedPrdLink {
  id: string;
  prdVersionId: string;
  token: string;
  expiresAt?: string;
  viewCount: number;
  createdAt: string;
}

export interface Skill {
  id: string;
  scope: 'GLOBAL' | 'WORKSPACE';
  workspaceId?: string;
  name: string;
  slug: string;
  description: string;
  sourceType: 'LOCAL_FOLDER' | 'WEB_UPLOAD' | 'GIT_REGISTRY';
  sourceRef?: string;
  promptModule: string;
  allowedTools: string;
  configSchema?: string;
  version: string;
  isActive: boolean;
  installedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgentRun {
  id: string;
  projectId: string;
  userId?: string;
  agentType: string;
  modelUsed: string;
  escalated: boolean;
  skillsApplied?: string;
  inputTokens?: number;
  outputTokens?: number;
  estimatedCostUsd?: string;
  startedAt: string;
  completedAt?: string;
  status: 'running' | 'completed' | 'failed';
  errorMessage?: string;
}

export interface AgentRunStats {
  totalRuns: number;
  completedRuns: number;
  failedRuns: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalEstimatedCostUsd: number;
}

export interface ApiError {
  message: string;
  statusCode?: number;
  code?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────

let isRefreshing = false;
let refreshPromise: Promise<boolean> | null = null;

async function refreshAccessToken(): Promise<boolean> {
  if (isRefreshing && refreshPromise) return refreshPromise;

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        useAuthStore.getState().clearAuth();
        return false;
      }
      const data = await res.json();
      useAuthStore.getState().setAuth(data.user, data.accessToken);
      return true;
    } catch {
      useAuthStore.getState().clearAuth();
      return false;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const { accessToken } = useAuthStore.getState();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (res.status === 429) {
    toast.error('Rate limit reached. Please wait a moment and try again.');
    throw { message: 'Rate limit exceeded', statusCode: 429 } as ApiError;
  }

  if (res.status === 401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      const newToken = useAuthStore.getState().accessToken;
      if (newToken) {
        headers['Authorization'] = `Bearer ${newToken}`;
      }
      const retryRes = await fetch(path, {
        ...options,
        headers,
        credentials: 'include',
      });
      if (!retryRes.ok) {
        const err = await retryRes.json().catch(() => ({ message: 'Request failed' }));
        throw err as ApiError;
      }
      return retryRes.json();
    }
    throw { message: 'Session expired. Please sign in again.', statusCode: 401 } as ApiError;
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: 'Request failed' }));
    throw err as ApiError;
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

// ─── Auth API ─────────────────────────────────────────────────────────

export const authApi = {
  register: (data: { email: string; password: string; name: string }) =>
    apiFetch<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  login: (data: { email: string; password: string }) =>
    apiFetch<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  refresh: () => refreshAccessToken(),

  logout: () =>
    apiFetch<{ message: string }>('/api/auth/logout', { method: 'POST' }),

  logoutAll: () =>
    apiFetch<{ message: string }>('/api/auth/logout-all', { method: 'POST' }),
};

// ─── Projects API ─────────────────────────────────────────────────────

export const projectsApi = {
  list: (workspaceId?: string) => {
    const params = workspaceId ? `?workspaceId=${workspaceId}` : '';
    return apiFetch<Project[]>(`/api/projects${params}`);
  },

  create: (data: { workspaceId?: string; name: string; description?: string; mode?: 'non-coder' | 'developer' }) =>
    apiFetch<Project>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  get: (id: string) =>
    apiFetch<Project>(`/api/projects/${id}`),

  update: (id: string, data: Partial<Pick<Project, 'name' | 'description' | 'mode' | 'status'>>) =>
    apiFetch<Project>(`/api/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  delete: (id: string) =>
    apiFetch<{ message: string }>(`/api/projects/${id}`, { method: 'DELETE' }),
};

// ─── Chat API ─────────────────────────────────────────────────────────

export const chatApi = {
  send: (projectId: string, data: { message: string }) =>
    apiFetch<ConversationMessage>(`/api/projects/${projectId}/chat`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getMessages: (projectId: string) =>
    apiFetch<ConversationMessage[]>(`/api/projects/${projectId}/chat`),

  generatePrd: (projectId: string, data?: { userRequest?: string }) =>
    apiFetch<PrdVersion>(`/api/projects/${projectId}/generate-prd`, {
      method: 'POST',
      body: JSON.stringify(data ?? {}),
    }),

  sendStreaming: async (
    projectId: string,
    data: { message: string },
    onChunk: (text: string) => void,
    onDone: (message: ConversationMessage) => void,
    onError: (err: Error) => void,
  ): Promise<void> => {
    const { accessToken } = useAuthStore.getState();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    try {
      const res = await fetch(`/api/projects/${projectId}/chat?stream=true`, {
        method: 'POST',
        headers,
        credentials: 'include',
      });

      if (res.status === 401) {
        const refreshed = await refreshAccessToken();
        if (refreshed) {
          const newToken = useAuthStore.getState().accessToken;
          if (newToken) headers['Authorization'] = `Bearer ${newToken}`;
          const retryRes = await fetch(`/api/projects/${projectId}/chat?stream=true`, {
            method: 'POST',
            headers,
            credentials: 'include',
          });
          if (!retryRes.ok) {
            const errBody = await retryRes.json().catch(() => ({ message: 'Request failed' }));
            onError(new Error(errBody.message || 'Request failed'));
            return;
          }
          await processSSEStream(retryRes, onChunk, onDone, onError);
          return;
        }
        onError(new Error('Session expired. Please sign in again.'));
        return;
      }

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ message: 'Request failed' }));
        onError(new Error(errBody.message || 'Request failed'));
        return;
      }

      await processSSEStream(res, onChunk, onDone, onError);
    } catch (err) {
      onError(err instanceof Error ? err : new Error('Network error'));
    }
  },
};

async function processSSEStream(
  res: Response,
  onChunk: (text: string) => void,
  onDone: (message: ConversationMessage) => void,
  onError: (err: Error) => void,
) {
  const reader = res.body?.getReader();
  if (!reader) {
    onError(new Error('No response body'));
    return;
  }

  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data: ')) continue;

        try {
          const parsed = JSON.parse(trimmed.slice(6));
          if (parsed.type === 'token' && parsed.content) {
            onChunk(parsed.content);
          } else if (parsed.type === 'done' && parsed.message) {
            onDone(parsed.message as ConversationMessage);
          } else if (parsed.type === 'error') {
            onError(new Error(parsed.content || 'Stream error'));
          }
        } catch {
          // Skip malformed lines
        }
      }
    }
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Stream read error'));
  } finally {
    reader.releaseLock();
  }
}

// ─── PRD API ──────────────────────────────────────────────────────────

export const prdApi = {
  versions: (projectId: string) =>
    apiFetch<PrdVersion[]>(`/api/projects/${projectId}/prd-versions`),

  getVersion: (id: string) =>
    apiFetch<PrdVersion>(`/api/prd-versions/${id}`),

  updateVersion: (id: string, data: Partial<Pick<PrdVersion, 'title' | 'content' | 'status'>>) =>
    apiFetch<PrdVersion>(`/api/prd-versions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  share: (id: string) =>
    apiFetch<SharedPrdLink>(`/api/prd-versions/${id}/share`, {
      method: 'POST',
    }),
};

// ─── Skills API ───────────────────────────────────────────────────────

export const skillsApi = {
  list: (workspaceId?: string) => {
    const params = workspaceId ? `?workspaceId=${workspaceId}` : '';
    return apiFetch<Skill[]>(`/api/skills${params}`);
  },

  create: (data: {
    name: string;
    slug: string;
    description: string;
    promptModule: string;
    allowedTools: string[];
    scope?: 'GLOBAL' | 'WORKSPACE';
    workspaceId?: string;
  }) =>
    apiFetch<Skill>('/api/skills', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: string, data: Partial<Pick<Skill, 'name' | 'description' | 'promptModule' | 'allowedTools' | 'isActive' | 'version'>>) =>
    apiFetch<Skill>(`/api/skills/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  delete: (id: string) =>
    apiFetch<{ message: string }>(`/api/skills/${id}`, { method: 'DELETE' }),

  reload: () =>
    apiFetch<{ message: string }>('/api/skills/reload', { method: 'POST' }),
};

// ─── Agent Runs API ───────────────────────────────────────────────────

export const agentRunsApi = {
  list: (projectId?: string) => {
    const params = projectId ? `?projectId=${projectId}` : '';
    return apiFetch<AgentRun[]>(`/api/agent-runs${params}`);
  },

  stats: (workspaceId?: string, period?: string) => {
    const p = new URLSearchParams();
    if (workspaceId) p.set('workspaceId', workspaceId);
    if (period) p.set('period', period);
    const params = p.toString() ? `?${p.toString()}` : '';
    return apiFetch<AgentRunStats>(`/api/agent-runs/stats${params}`);
  },
};

// ─── Workspaces API ───────────────────────────────────────────────────

export const workspacesApi = {
  list: () =>
    apiFetch<Workspace[]>('/api/workspaces'),

  get: (id: string) =>
    apiFetch<Workspace>(`/api/workspaces/${id}`),

  create: (data: { name: string; description?: string }) =>
    apiFetch<Workspace>('/api/workspaces', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: string, data: Partial<Pick<Workspace, 'name' | 'description'>>) =>
    apiFetch<Workspace>(`/api/workspaces/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  delete: (id: string) =>
    apiFetch<{ message: string }>(`/api/workspaces/${id}`, { method: 'DELETE' }),

  // Workspace members
  getMembers: (workspaceId: string) =>
    apiFetch<any[]>(`/api/workspaces/${workspaceId}/members`),

  addMember: (workspaceId: string, data: { userId: string; role?: string }) =>
    apiFetch<any>(`/api/workspaces/${workspaceId}/members`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateMember: (workspaceId: string, userId: string, data: { role: string }) =>
    apiFetch<any>(`/api/workspaces/${workspaceId}/members/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  removeMember: (workspaceId: string, userId: string) =>
    apiFetch<{ message: string }>(`/api/workspaces/${workspaceId}/members/${userId}`, { method: 'DELETE' }),
};