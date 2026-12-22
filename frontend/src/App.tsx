import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { EmailVerificationBanner } from './components/EmailVerificationBanner';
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
import { VerifyEmailPage } from './pages/VerifyEmailPage';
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
          <div className="flex min-h-screen flex-col bg-[#F8F9FA]">
            <Navbar />
            <EmailVerificationBanner />
            <main className="flex-1">
              <Routes>
                {/* Public & Search */}
                <Route path="/" element={<HomeSearchPage />} />
                <Route path="/jobs/:id" element={<JobDetailPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />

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

            <footer className="mt-10 border-t-2 border-utt-600 bg-navy-800 py-5 text-center text-xs text-slate-300">
              © 2026 <span className="font-semibold text-utt-300">JobUTT</span> — Hệ thống Tuyển
              dụng &amp; Tìm việc làm trực tuyến
            </footer>
          </div>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
};

export default App;
