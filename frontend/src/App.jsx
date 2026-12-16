import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import { PageLoader } from './components/ui';

// Route-level code splitting keeps the first load small
const LandingPage = lazy(() => import('./pages/LandingPage'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const OAuth2RedirectHandler = lazy(() => import('./pages/OAuth2RedirectHandler'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const ActivityLogging = lazy(() => import('./pages/ActivityLogging'));
const Goals = lazy(() => import('./pages/Goals'));
const Rewards = lazy(() => import('./pages/Rewards'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Profile = lazy(() => import('./pages/Profile'));
const Certificate = lazy(() => import('./pages/Certificate'));
const RoutePlanner = lazy(() => import('./pages/RoutePlanner'));
const OrganizationDashboard = lazy(() => import('./pages/OrganizationDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const NotFound = lazy(() => import('./pages/NotFound'));

function App() {
  return (
    <Router>
      <AuthProvider>
        <Suspense fallback={<div className="min-h-screen bg-mist"><PageLoader /></div>}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/oauth2/redirect" element={<OAuth2RedirectHandler />} />

            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/log-activity" element={<ActivityLogging />} />
              <Route path="/goals" element={<Goals />} />
              <Route path="/rewards" element={<Rewards />} />
              <Route path="/leaderboard" element={<Leaderboard />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/certificate" element={<Certificate />} />
              <Route path="/route-planner" element={<RoutePlanner />} />
              <Route
                path="/organization-dashboard"
                element={
                  <ProtectedRoute allowedRoles={['ROLE_ORGANIZATION_ADMIN', 'ROLE_ADMIN']}>
                    <OrganizationDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin-dashboard"
                element={
                  <ProtectedRoute allowedRoles={['ROLE_ADMIN']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="/home" element={<Navigate to="/" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>

        <ToastContainer position="bottom-right" autoClose={3500} hideProgressBar newestOnTop closeOnClick pauseOnHover theme="light" />
      </AuthProvider>
    </Router>
  );
}

export default App;
