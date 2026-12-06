import React, { useEffect } from 'react';
import { authService } from '../services/auth';

// AuthCallback — lightweight route for OAuth popup flow. Supabase SDK parses the auth
// tokens from the URL hash, then notifies the opener window via postMessage and closes.
const AuthCallback: React.FC = () => {
  useEffect(() => {
    authService.completeOAuthCallback().then((hasSession) => {
      if (window.opener) {
        window.opener.postMessage(
          { type: 'supabase-auth-complete', session: hasSession },
          window.location.origin
        );
        window.close();
      } else {
        // Direct navigation (mobile redirect fallback) — go home
        window.location.href = '/';
      }
    });
  }, []);

  return (
    <div className="flex items-center justify-center h-screen bg-[#0B1120] text-white">
      <p className="text-sm text-slate-400">Completing sign-in...</p>
    </div>
  );
};

export default AuthCallback;
