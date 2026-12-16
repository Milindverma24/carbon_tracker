import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from './ui';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading, exitTo } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-mist">
        <PageLoader />
      </div>
    );
  }

  if (!user) {
    // Signed out on purpose: go where the sign-out asked (home, or sign-up when leaving the demo)
    if (exitTo) return <Navigate to={exitTo} replace />;
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export default ProtectedRoute;
