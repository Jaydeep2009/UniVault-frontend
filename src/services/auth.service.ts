import apiClient from '../lib/api-client';
import type { AuthResponse, LoginRequest, SignupRequest, GoogleAuthRequest } from '../types';

export const authService = {
  async signup(data: SignupRequest): Promise<AuthResponse> {
    console.log('[AuthService] Signing up user:', { email: data.email });
    const response = await apiClient.post('/auth/signup', data);
    console.log('[AuthService] Signup successful:', { userId: response.data.userId });
    return response.data;
  },

  async login(data: LoginRequest): Promise<AuthResponse> {
    console.log('[AuthService] Logging in user:', { email: data.email });
    const response = await apiClient.post('/auth/login', data);
    console.log('[AuthService] Login successful:', { userId: response.data.userId });
    return response.data;
  },

  async authenticateWithGoogle(data: GoogleAuthRequest): Promise<AuthResponse> {
    console.log('[AuthService] Authenticating with Google via Supabase');
    const response = await apiClient.post('/auth/google', data);
    console.log('[AuthService] Google authentication successful');
    return response.data;
  },
};
