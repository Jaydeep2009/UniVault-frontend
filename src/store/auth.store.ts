import { create } from 'zustand';

interface AuthState {
  token: string | null;
  isAuthenticated: boolean;
  login: (token: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem('jwt_token'),
  isAuthenticated: !!localStorage.getItem('jwt_token'),
  login: (token: string) => {
    localStorage.setItem('jwt_token', token);
    set({ token, isAuthenticated: true });
  },
  logout: () => {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('user_email');
    set({ token: null, isAuthenticated: false });
    console.log('[AuthStore] User logged out');
    window.location.href = '/login';
  },
}));

// Expose auth store globally for API client to use
(window as any).__authStore = useAuthStore.getState();
