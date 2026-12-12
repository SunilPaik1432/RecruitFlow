import { X } from 'lucide-react'

export function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-header">
      <div>
        {eyebrow && <span className="page-overline">{eyebrow}</span>}
        <h1 className="page-title">{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {action && <div className="page-header-action">{action}</div>}
    </div>
  )
}

export function RecordDialog({ title, children, onClose, labelledBy }) {
  return (
    <div className="dialog-backdrop">
      <section
        className="record-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
      >
        <header className="dialog-header">
          <div>
            <span className="dialog-kicker">RECRUITFLOW WORKSPACE</span>
            <h2 id={labelledBy}>{title}</h2>
          </div>
          <button className="icon-button dialog-close" type="button" onClick={onClose} aria-label="Close dialog">
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        {children}
      </section>
    </div>
  )
}

export function ConfirmDialog({ title, message, confirmLabel, busy, onCancel, onConfirm }) {
  return (
    <div className="dialog-backdrop">
      <section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <div className="confirm-symbol" aria-hidden="true">!</div>
        <h2 id="confirm-title">{title}</h2>
        <p>{message}</p>
        <div className="confirm-actions">
          <button className="button button-secondary" type="button" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button className="button button-danger" type="button" onClick={onConfirm} disabled={busy}>
            {busy ? 'Deleting…' : confirmLabel || 'Delete'}
          </button>
        </div>
      </section>
    </div>
  )
}

export function SkillBadges({ skills = [], emptyLabel = 'No skills added' }) {
  if (!skills.length) return <span className="muted-copy">{emptyLabel}</span>
  return (
    <ul className="skill-list">
      {skills.map((skill, index) => <li className="skill-chip" key={`${skill}-${index}`}>{skill}</li>)}
    </ul>
  )
}

export function PaginationControls({ pagination, onPageChange, loading }) {
  const page = pagination?.page || 1
  const pages = Math.max(1, pagination?.pages || 1)
  const total = pagination?.total || 0
  return (
    <div className="pagination">
      <span>{total} {total === 1 ? 'record' : 'records'}</span>
      <div className="pagination-controls">
        <button
          className="button button-secondary"
          type="button"
          disabled={loading || page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        <span className="pagination-page">Page {page} of {pages}</span>
        <button
          className="button button-secondary"
          type="button"
          disabled={loading || page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  )
}
