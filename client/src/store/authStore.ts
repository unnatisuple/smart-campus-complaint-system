import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User, Role } from '../types';
import client from '../api/client';

interface AuthStore {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string, role: Role) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  setLoading: (v: boolean) => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email, password, role) => {
        set({ isLoading: true });

        try {
          const response = await client.post('/auth/login', {
            email,
            password,
            role,
          });

          const { user, accessToken } = response.data;
          
          set({
            user,
            token: accessToken,
            isAuthenticated: true,
            isLoading: false,
          });

          return { success: true };
        } catch (err: any) {
          set({ isLoading: false });
          const errorMessage = err.response?.data?.error || 'Invalid credentials or connection issue.';
          return { success: false, error: errorMessage };
        }
      },

      logout: () => {
        client.post('/auth/logout').catch(() => {});
        set({ user: null, token: null, isAuthenticated: false });
      },

      setLoading: (v) => set({ isLoading: v }),
    }),
    {
      name: 'smart-campus-auth',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
