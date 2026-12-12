import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './useAuth.js'
import { ErrorState, PageLoader } from '../components/Feedback.jsx'

export function ProtectedRoute({ children, fallback }) {
  const { status, authError, retrySession } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return fallback || <PageLoader label="Restoring your session" />
  }
  if (status === 'error') {
    return <ErrorState message={authError} onRetry={retrySession} />
  }
  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  return children
}

export function GuestRoute({ children }) {
  const { status, authError, retrySession } = useAuth()

  if (status === 'loading') {
    return <PageLoader label="Checking your session" />
  }
  if (status === 'error') {
    return <ErrorState message={authError} onRetry={retrySession} />
  }
  if (status === 'authenticated') {
    return <Navigate to="/" replace />
  }
  return children
}
