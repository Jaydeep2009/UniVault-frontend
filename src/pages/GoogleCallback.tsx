import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { authService } from '../services/auth.service';
import { useAuthStore } from '../store/auth.store';
import toast from 'react-hot-toast';
import './GoogleCallback.css';

export function GoogleCallback() {
  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);

  useEffect(() => {
    handleCallback();
  }, []);

  async function handleCallback() {
    try {
      console.log('[GoogleCallback] Starting authentication callback');
      
      // Get session from Supabase
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError) {
        console.error('[GoogleCallback] Session error:', sessionError);
        throw sessionError;
      }
      
      if (!session) {
        console.error('[GoogleCallback] No session found');
        throw new Error('No session found after authentication');
      }

      console.log('[GoogleCallback] Supabase session retrieved, authenticating with backend');

      // Send ONLY the Supabase access token to backend
      // Backend will cryptographically verify it and extract all user info securely
      const response = await authService.authenticateWithGoogle({
        supabaseAccessToken: session.access_token
      });

      console.log('[GoogleCallback] Backend authentication successful');

      // Store UniVault JWT
      login(response.token);
      localStorage.setItem('user_email', response.email);
      
      setStatus('success');
      toast.success('Successfully logged in with Google!');
      
      // Redirect to dashboard
      setTimeout(() => navigate('/dashboard', { replace: true }), 500);
      
    } catch (error: any) {
      console.error('[GoogleCallback] Authentication failed:', error);
      setStatus('error');
      
      let errorMessage = 'Authentication failed';
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      toast.error(errorMessage);
      
      // Redirect to login after error
      setTimeout(() => navigate('/login', { replace: true }), 2000);
    }
  }

  return (
    <div className="auth-callback-container">
      {status === 'processing' && (
        <div className="callback-processing">
          <div className="spinner" />
          <h2>Completing authentication...</h2>
          <p>Please wait while we verify your Google account</p>
        </div>
      )}
      
      {status === 'success' && (
        <div className="callback-success">
          <div className="success-icon">✓</div>
          <h2>Authentication successful!</h2>
          <p>Redirecting to dashboard...</p>
        </div>
      )}
      
      {status === 'error' && (
        <div className="callback-error">
          <div className="error-icon">✕</div>
          <h2>Authentication failed</h2>
          <p>Redirecting to login...</p>
        </div>
      )}
    </div>
  );
}
