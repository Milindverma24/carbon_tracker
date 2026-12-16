import React, { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from '../components/ui';

const OAuth2RedirectHandler = () => {
  const { handleOAuth2LoginSuccess } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const hasRun = useRef(false);

  useEffect(() => {
    if (hasRun.current) return;
    hasRun.current = true;
    // Tokens arrive in the URL fragment (#token=...), which is never sent to a server.
    // The query string is still read so links from an older backend keep working.
    const params = new URLSearchParams(location.hash.replace(/^#/, '') || location.search);
    const token = params.get('token');
    const refreshToken = params.get('refresh_token');

    if (token && refreshToken) {
      // Remove tokens from the address bar and history right away
      window.history.replaceState(null, '', '/oauth2/redirect');
      handleOAuth2LoginSuccess(token, refreshToken).then(() => navigate('/dashboard', { replace: true }));
    } else {
      navigate('/login?error=oauth', { replace: true });
    }
  }, [location, handleOAuth2LoginSuccess, navigate]);

  return (
    <div className="min-h-screen bg-mist">
      <PageLoader label="Signing you in with Google" />
    </div>
  );
};

export default OAuth2RedirectHandler;
