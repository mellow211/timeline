import { create } from 'zustand';
import type { UserSummary } from '@timeline/shared';
import { apiFetch, getToken, setToken } from '../api/client';

interface AuthState {
  user: UserSummary | null;
  loading: boolean;
  initialized: boolean;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: false,
  initialized: false,

  init: async () => {
    const token = getToken();
    if (token) {
      try {
        const data = await apiFetch<{ user: UserSummary }>('/api/auth/me');
        set({ user: data.user, initialized: true });
        return;
      } catch {
        setToken(null);
      }
    }
    try {
      const guest = await apiFetch<{ token: string; user: UserSummary }>('/api/auth/guest', {
        method: 'POST',
      });
      setToken(guest.token);
      set({ user: guest.user, initialized: true });
    } catch {
      set({ user: null, initialized: true });
    }
  },

  login: async (email, password) => {
    set({ loading: true });
    try {
      const data = await apiFetch<{ token: string; user: UserSummary }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(data.token);
      set({ user: data.user, loading: false });
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  register: async (name, email, password) => {
    set({ loading: true });
    try {
      const data = await apiFetch<{ token: string; user: UserSummary }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      });
      setToken(data.token);
      set({ user: data.user, loading: false });
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  logout: () => {
    setToken(null);
    set({ user: null });
  },
}));
