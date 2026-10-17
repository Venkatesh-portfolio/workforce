import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
// import { ToastProvider } from './context/ToastContext';

// Pages
import { LandingPage } from './pages/LandingPage';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { IVRSimulator } from './pages/IVRSimulator';
import { WorkerDashboard } from './pages/WorkerDashboard';
import { EmployerDashboard } from './pages/EmployerDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { EmployerProfilePage, JobDetailsPage, WorkerDetailsPage } from './pages/MarketplaceDetails';

// Layouts
import { PublicLayout } from './components/layout/PublicLayout';
import { WorkerShell } from './components/layout/WorkerShell';
import { EmployerShell } from './components/layout/EmployerShell';
import { AdminShell } from './components/layout/AdminShell';

// ProtectedRoute component
const ProtectedRoute: React.FC<{ children: React.ReactNode; allowedRoles?: string[] }> = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin w-8 h-8 border-2 border-[#0066FF] border-t-transparent rounded-full" />
      </div>
    );
  }
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  
  return <>{children}</>;
};

export const App: React.FC = () => (
  <AuthProvider>
    {/* <ToastProvider> */}
      <BrowserRouter>
        <Routes>
          {/* Public routes with Navbar */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/ivr" element={<IVRSimulator />} />
            <Route path="/telephone" element={<IVRSimulator />} />
          </Route>

          {/* Worker routes with mobile layout */}
          <Route path="/worker" element={
            <ProtectedRoute allowedRoles={['WORKER', 'ADMIN']}>
              <WorkerShell />
            </ProtectedRoute>
          }>
            <Route index element={<WorkerDashboard />} />
            <Route path="discover" element={<WorkerDashboard />} />
            <Route path="find-work" element={<Navigate to="/worker/discover" replace />} />
            <Route path="activity" element={<WorkerDashboard />} />
            <Route path="profile" element={<WorkerDashboard />} />
            <Route path="jobs/:id" element={<JobDetailsPage />} />
            <Route path="jobs" element={<Navigate to="/worker/activity?tab=active" replace />} />
          </Route>

          {/* Employer routes with mobile layout */}
          <Route path="/employer" element={
            <ProtectedRoute allowedRoles={['EMPLOYER', 'ADMIN']}>
              <EmployerShell />
            </ProtectedRoute>
          }>
            <Route index element={<EmployerDashboard />} />
            <Route path="find-workers" element={<EmployerDashboard />} />
            <Route path="activity" element={<EmployerDashboard />} />
            <Route path="profile" element={<EmployerProfilePage />} />
            <Route path="jobs/:id" element={<JobDetailsPage employerView />} />
            <Route path="jobs" element={<Navigate to="/employer/activity?tab=manage-jobs" replace />} />
            <Route path="workers/:id" element={<WorkerDetailsPage />} />
          </Route>

          {/* Admin routes with admin layout */}
          <Route path="/admin" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminShell />
            </ProtectedRoute>
          }>
            <Route index element={<AdminDashboard />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    {/* </ToastProvider> */}
  </AuthProvider>
);
