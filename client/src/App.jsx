import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './auth/AuthProvider.jsx'
import { GuestRoute, ProtectedRoute } from './auth/RouteGuards.jsx'
import AppShell from './components/AppShell.jsx'
import { PageLoader } from './components/Feedback.jsx'
import ApplicationDetailPage from './pages/ApplicationDetailPage.jsx'
import ApplicationsPage from './pages/ApplicationsPage.jsx'
import CandidateDetailPage from './pages/CandidateDetailPage.jsx'
import CandidatesPage from './pages/CandidatesPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import JobDetailPage from './pages/JobDetailPage.jsx'
import JobMatchesPage from './pages/JobMatchesPage.jsx'
import JobsPage from './pages/JobsPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={(
              <GuestRoute>
                <LoginPage />
              </GuestRoute>
            )}
          />
          <Route
            path="/register"
            element={(
              <GuestRoute>
                <RegisterPage />
              </GuestRoute>
            )}
          />
          <Route
            element={(
              <ProtectedRoute fallback={<PageLoader label="Restoring your session" />}>
                <AppShell />
              </ProtectedRoute>
            )}
          >
            <Route index element={<DashboardPage />} />
            <Route path="candidates" element={<CandidatesPage />} />
            <Route path="candidates/:candidateId" element={<CandidateDetailPage />} />
            <Route path="jobs" element={<JobsPage />} />
            <Route path="jobs/:jobId/matches" element={<JobMatchesPage />} />
            <Route path="jobs/:jobId" element={<JobDetailPage />} />
            <Route path="applications" element={<ApplicationsPage />} />
            <Route path="applications/:applicationId" element={<ApplicationDetailPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              borderRadius: '12px',
              background: '#101b3b',
              color: '#fff',
              fontSize: '14px',
            },
          }}
        />
      </BrowserRouter>
    </AuthProvider>
  )
}
