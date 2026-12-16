import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import api from '../services/api';
import { toast } from 'react-toastify';

const AuthContext = createContext(null);

/** What the login, register and demo endpoints return, turned into the stored session. */
function profileFrom(data) {
  return {
    id: data.userId,
    username: data.username,
    email: data.email,
    role: data.role,
    organizationId: data.organizationId,
    organizationName: data.organizationName,
    demo: Boolean(data.demo),
  };
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Where to go after signing out on purpose. The route guard uses it instead of /login, because a
  // navigate() fired next to the sign-out would race the guard's own redirect.
  const [exitTo, setExitTo] = useState(null);

  const storeSession = useCallback((data) => {
    const userProfile = profileFrom(data);
    localStorage.setItem('token', data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    localStorage.setItem('user', JSON.stringify(userProfile));
    setExitTo(null);
    setUser(userProfile);
  }, []);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (storedUser && token) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        // Corrupted localStorage — clear and force re-login
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
      }
    }
    setLoading(false);
  }, []);

  const login = async (usernameOrEmail, password) => {
    try {
      const response = await api.post('/api/auth/login', { usernameOrEmail, password });
      if (response.data.success) {
        storeSession(response.data.data);
        return true;
      }
    } catch (error) {
      const msg = extractErrorMessage(error, 'That username or password is incorrect.');
      toast.error(msg);
    }
    return false;
  };

  const register = async (username, email, password, role, organizationName, organizationId) => {
    try {
      const response = await api.post('/api/auth/register', {
        username,
        email,
        password,
        role,
        organizationName: organizationName || undefined,
        organizationId: organizationId || undefined,
      });
      if (response.data.success) {
        storeSession(response.data.data);
        toast.success('Your account is ready.');
        return true;
      }
    } catch (error) {
      const msg = extractErrorMessage(error, 'We couldn\'t create your account. Check the details and try again.');
      toast.error(msg);
    }
    return false;
  };

  /** "Try the demo": the server makes a throwaway account with a month of sample data. */
  const startDemo = async () => {
    try {
      const response = await api.post('/api/auth/demo');
      if (response.data.success) {
        storeSession(response.data.data);
        return true;
      }
    } catch (error) {
      toast.error(extractErrorMessage(error, "We couldn't start the demo. Try again in a moment."));
    }
    return false;
  };

  /**
   * Logout: blacklist tokens on the server first, then clear local state.
   * This ensures revoked tokens cannot be reused even before their natural expiry.
   */
  const logout = useCallback(async (redirectTo = '/') => {
    const accessToken = localStorage.getItem('token');
    const refreshToken = localStorage.getItem('refreshToken');

    // Clear the local session first, so requests still in flight that come back 401 once the
    // tokens are revoked aren't mistaken for an expired session
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    sessionStorage.clear();
    setExitTo(redirectTo);
    setUser(null);

    // Then revoke both tokens on the server (they're sent in the body)
    if (accessToken || refreshToken) {
      try {
        await api.post('/api/auth/logout', { accessToken, refreshToken });
      } catch {
        // If the server is unreachable, the local session is already gone
      }
    }
  }, []);

  const fetchUserProfile = useCallback(async () => {
    try {
      const response = await api.get('/api/users/me');
      if (response.data.success) {
        const data = response.data.data;
        localStorage.setItem('user', JSON.stringify(data));
        setUser(data);
        
      }
    } catch (error) {
      toast.error("We couldn't finish signing you in with Google. Please try again.");
      // Clear tokens and force re-login if profile fetch fails
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleOAuth2LoginSuccess = useCallback(async (token, refreshToken) => {
    setLoading(true);
    localStorage.setItem('token', token);
    localStorage.setItem('refreshToken', refreshToken);
    await fetchUserProfile();
  }, [fetchUserProfile]);

  const updateUserState = useCallback((updatedUser) => {
    localStorage.setItem('user', JSON.stringify(updatedUser));
    setUser(updatedUser);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, exitTo, login, register, startDemo, logout, handleOAuth2LoginSuccess, updateUserState }}>
      {children}
    </AuthContext.Provider>
  );
};

/**
 * Extracts a human-readable error message from an Axios error response.
 * Handles both simple string messages and nested validation error maps.
 */
function extractErrorMessage(error, fallback) {
  if (!error.response) {
    return "Can't reach the server. Check your connection and try again.";
  }
  const data = error.response?.data;
  if (!data) return fallback;

  // Direct message from ApiResponse
  if (data.message && typeof data.message === 'string') {
    return data.message;
  }

  // Validation error map (field -> message)
  if (data.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
    const firstError = Object.values(data.data)[0];
    if (firstError) return firstError;
  }

  return fallback;
}

export const useAuth = () => useContext(AuthContext);
