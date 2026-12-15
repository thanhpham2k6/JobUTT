import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AdminPage } from './pages/AdminPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { HomeSearchPage } from './pages/HomeSearchPage';
import { JobDetailPage } from './pages/JobDetailPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { CandidateApplicationsPage } from './pages/candidate/CandidateApplicationsPage';
import { CandidateInterviewsPage } from './pages/candidate/CandidateInterviewsPage';
import { CandidateResumesPage } from './pages/candidate/CandidateResumesPage';
import { CandidateSavedJobsPage } from './pages/candidate/CandidateSavedJobsPage';
import { HrApplicationsPage } from './pages/hr/HrApplicationsPage';
import { HrCompanyPage } from './pages/hr/HrCompanyPage';
import { HrInterviewsPage } from './pages/hr/HrInterviewsPage';
import { HrJobsPage } from './pages/hr/HrJobsPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <div className="flex min-h-screen flex-col bg-slate-50">
            <Navbar />
            <main className="flex-1">
              <Routes>
                {/* Public & Search */}
                <Route path="/" element={<HomeSearchPage />} />
                <Route path="/jobs/:id" element={<JobDetailPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Candidate Space */}
                <Route
                  path="/candidate/resumes"
                  element={
                    <ProtectedRoute allowedRoles={['CANDIDATE']}>
                      <CandidateResumesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/candidate/saved-jobs"
                  element={
                    <ProtectedRoute allowedRoles={['CANDIDATE']}>
                      <CandidateSavedJobsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/candidate/applications"
                  element={
                    <ProtectedRoute allowedRoles={['CANDIDATE']}>
                      <CandidateApplicationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/candidate/interviews"
                  element={
                    <ProtectedRoute allowedRoles={['CANDIDATE']}>
                      <CandidateInterviewsPage />
                    </ProtectedRoute>
                  }
                />

                {/* HR Space */}
                <Route
                  path="/hr/company"
                  element={
                    <ProtectedRoute allowedRoles={['HR']}>
                      <HrCompanyPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/hr/jobs"
                  element={
                    <ProtectedRoute allowedRoles={['HR']}>
                      <HrJobsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/hr/applications"
                  element={
                    <ProtectedRoute allowedRoles={['HR']}>
                      <HrApplicationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/hr/interviews"
                  element={
                    <ProtectedRoute allowedRoles={['HR']}>
                      <HrInterviewsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Analytics (ADMIN & HR) */}
                <Route
                  path="/analytics"
                  element={
                    <ProtectedRoute allowedRoles={['ADMIN', 'HR']}>
                      <AnalyticsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Admin Space */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['ADMIN']}>
                      <AdminPage />
                    </ProtectedRoute>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>

            <footer className="mt-10 border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
              JobUTT — Đồ án Cơ sở Dữ liệu (Đề tài 3, Nhóm 1 · UTT) · React + Vite + Tailwind +
              Axios · MongoDB 7.0 Replica Set <code className="font-mono">rs0</code>
            </footer>
          </div>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
};

export default App;
