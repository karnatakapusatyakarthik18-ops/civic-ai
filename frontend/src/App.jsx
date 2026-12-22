import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Toast } from './components/Toast';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { CitizenPortal } from './pages/CitizenPortal';
import { DepartmentsDirectory } from './pages/DepartmentsDirectory';
import { DepartmentDashboard } from './pages/DepartmentDashboard';
import { SuperAdminDashboard } from './pages/SuperAdminDashboard';
import { EmergencyDashboard } from './pages/EmergencyDashboard';
import { TrackPage } from './pages/TrackPage';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/citizen" element={<CitizenPortal />} />
          <Route path="/departments" element={<DepartmentsDirectory />} />
          <Route path="/department/:deptId" element={<DepartmentDashboard />} />
          <Route path="/admin" element={<SuperAdminDashboard />} />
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
