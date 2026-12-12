import { AlertCircle, RefreshCw } from 'lucide-react'

export function PageLoader({ label = 'Loading' }) {
  return (
    <main className="loading-screen" role="status" aria-live="polite">
      <span className="loading-mark" aria-hidden="true" />
      <span>{label}…</span>
    </main>
  )
}

export function LoadingState({ label = 'Loading' }) {
  return (
    <div className="loading-state" role="status" aria-live="polite" aria-label={label}>
      <span className="loading-mark" aria-hidden="true" />
      <span>{label}…</span>
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <section className="feedback-card error-card" role="alert">
      <span className="feedback-icon error-icon"><AlertCircle size={20} aria-hidden="true" /></span>
      <div className="feedback-content">
        <h2>We couldn’t load this page</h2>
        <p>{message || 'Something went wrong. Please try again.'}</p>
        {onRetry && (
          <button className="button button-secondary" type="button" onClick={onRetry}>
            <RefreshCw size={16} aria-hidden="true" />
            Try again
          </button>
        )}
      </div>
    </section>
  )
}

export function EmptyState({ title, description, action }) {
  return (
    <section className="feedback-card empty-card">
      <div className="empty-art" aria-hidden="true"><span /></div>
      <div className="feedback-content">
        <h2>{title}</h2>
        <p>{description}</p>
        {action}
      </div>
    </section>
  )
}

export function SkeletonRows({ count = 4 }) {
  return (
    <div className="skeleton-list" role="status" aria-label="Loading records">
      {Array.from({ length: count }, (_, index) => (
        <div className="skeleton-row" key={index}>
          <span className="skeleton-avatar" />
          <span className="skeleton-lines"><i /><i /></span>
          <span className="skeleton-pill" />
        </div>
      ))}
    </div>
  )
}
