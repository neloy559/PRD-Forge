import { create } from 'zustand';

interface AuthState {
  user: {
    id: string;
    email: string;
    name: string | null;
    role: string;
  } | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  workspaceId: string | null;

  // Actions
  setAuth: (user: AuthState['user'], accessToken: string, workspaceId?: string) => void;
  clearAuth: () => void;
  setLoading: (loading: boolean) => void;
  updateUser: (updates: Partial<NonNullable<AuthState['user']>>) => void;
  setWorkspace: (workspaceId: string | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,
  isLoading: true,
  workspaceId: null,

  setAuth: (user, accessToken, workspaceId) => {
    // Store access token in memory only (never localStorage)
    set({ user, accessToken, isAuthenticated: true, isLoading: false, workspaceId: workspaceId || null });
  },

  clearAuth: () => {
    set({ user: null, accessToken: null, isAuthenticated: false, isLoading: false, workspaceId: null });
  },

  setLoading: (isLoading) => set({ isLoading }),

  updateUser: (updates) =>
    set((state) => ({
      user: state.user ? { ...state.user, ...updates } : null,
    })),

  setWorkspace: (workspaceId) => set({ workspaceId }),
}));