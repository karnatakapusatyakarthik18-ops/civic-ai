import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { Toast } from './components/Toast';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { FeatureIntroPage } from './pages/FeatureIntroPage';
import { CitizenPortal } from './pages/CitizenPortal';
import { DepartmentsDirectory } from './pages/DepartmentsDirectory';
import { DepartmentDashboard } from './pages/DepartmentDashboard';
import { SuperAdminDashboard } from './pages/SuperAdminDashboard';
import { EmergencyDashboard } from './pages/EmergencyDashboard';
import { TrackPage } from './pages/TrackPage';

function RootEntry() {
  const { currentUser } = useApp();
  if (!currentUser) return <LoginPage />;
  return <LandingPage />;
}

function ProtectedAdminRoute() {
  const { currentUser } = useApp();
  if (currentUser?.role !== 'super_admin') {
    return <Navigate to="/login" replace />;
  }
  return <SuperAdminDashboard />;
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootEntry />} />
          <Route path="/home" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/intro" element={<FeatureIntroPage />} />
          <Route path="/citizen" element={<CitizenPortal />} />
          <Route path="/departments" element={<DepartmentsDirectory />} />
          <Route path="/department/:deptId" element={<DepartmentDashboard />} />
          <Route path="/admin" element={<ProtectedAdminRoute />} />
          <Route path="/emergency" element={<EmergencyDashboard />} />
          <Route path="/track" element={<TrackPage />} />
          <Route path="/track/:id" element={<TrackPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toast />
      </BrowserRouter>
    </AppProvider>
  );
}
