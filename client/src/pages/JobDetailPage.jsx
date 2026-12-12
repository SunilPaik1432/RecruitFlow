import { useEffect, useState } from 'react'
import { ArrowLeft, BriefcaseBusiness, CalendarDays, MapPin, Pencil, Sparkles, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import api, { getApiError } from '../api/http.js'
import { formatDate } from '../api/records.js'
import { EmptyState, ErrorState, LoadingState } from '../components/Feedback.jsx'
import { ConfirmDialog, PageHeading, SkillBadges } from '../components/RecordUi.jsx'
import JobFormDialog from './JobFormDialog.jsx'

export default function JobDetailPage() {
  const { jobId } = useParams()
  const navigate = useNavigate()
  const [detail, setDetail] = useState({ id: null, job: null, applications: [], error: '', loading: true })
  const [reloadKey, setReloadKey] = useState(0)
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    api.get(`/jobs/${jobId}`)
      .then(({ data }) => {
        if (active) {
          setDetail({
            id: jobId,
            job: data.data.job,
            applications: data.data.applications,
            error: '',
            loading: false,
          })
        }
      })
      .catch((error) => {
        if (active) {
          setDetail({
            id: jobId,
            job: null,
            applications: [],
            error: getApiError(error).message,
            loading: false,
          })
        }
      })
    return () => { active = false }
  }, [jobId, reloadKey])

  function reload() {
    setDetail((current) => ({ ...current, loading: true, error: '' }))
    setReloadKey((key) => key + 1)
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      await api.delete(`/jobs/${jobId}`)
      toast.success('Job deleted.')
      navigate('/jobs', { replace: true })
    } catch (error) {
      toast.error(getApiError(error).message)
    } finally {
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  if (detail.id !== jobId || detail.loading) return <LoadingState label="Loading job details" />
  if (detail.error) return <ErrorState message={detail.error} onRetry={reload} />

  const job = detail.job
  const applications = detail.applications

  return (
    <div className="records-page">
      <Link className="back-link" to="/jobs"><ArrowLeft size={15} aria-hidden="true" /> Back to jobs</Link>
      <PageHeading
        eyebrow="JOB DETAILS"
        title={job.title}
        description={[job.department, job.location].filter(Boolean).join(' · ') || 'Role details and applicants'}
        action={(
          <div className="heading-actions">
            <Link className="button button-secondary" to={`/jobs/${jobId}/matches`}>
              <Sparkles size={15} aria-hidden="true" /> Find matches
            </Link>
            <button className="button button-secondary" type="button" onClick={() => setEditing(true)}>
              <Pencil size={15} aria-hidden="true" /> Edit job
            </button>
            <button className="button button-danger-outline" type="button" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={15} aria-hidden="true" /> Delete
            </button>
          </div>
        )}
      />
      <div className="detail-layout">
        <section className="detail-panel">
          <header className="detail-panel-heading">
            <span className="record-avatar job-avatar detail-avatar"><BriefcaseBusiness size={19} aria-hidden="true" /></span>
            <div>
              <h2>Role overview</h2>
              <p>Created {formatDate(job.createdAt)}</p>
            </div>
            <span className={`status-pill status-${job.status}`}>{job.status}</span>
          </header>
          <div className="detail-fields">
            <div className="detail-field"><span>Department</span><div>{job.department || 'Not specified'}</div></div>
            <div className="detail-field"><span>Location</span><div>{job.location ? <><MapPin size={15} aria-hidden="true" />{job.location}</> : 'Not specified'}</div></div>
            <div className="detail-field"><span>Created</span><div><CalendarDays size={15} aria-hidden="true" />{formatDate(job.createdAt)}</div></div>
          </div>
          <div className="detail-section">
            <h3>Description</h3>
            <p className="notes-copy">{job.description || 'No description provided.'}</p>
          </div>
          <div className="detail-section">
            <h3>Required skills</h3>
            <SkillBadges skills={job.requiredSkills} emptyLabel="No required skills defined" />
          </div>
          <div className="detail-section">
            <h3>Preferred skills</h3>
            <SkillBadges skills={job.preferredSkills} emptyLabel="No preferred skills defined" />
          </div>
        </section>
        <section className="detail-panel">
          <header className="detail-panel-heading section-heading-row">
            <div>
              <h2>Applicants</h2>
              <p>Recent applications for this job</p>
            </div>
            <span className="count-badge">{applications.length}</span>
          </header>
          {applications.length === 0 ? (
            <EmptyState title="No applicants yet" description="Applications linked to this job will appear here." />
          ) : (
            <div className="related-list">
              {applications.map((application) => (
                <Link className="related-row" key={application._id} to={`/applications/${application._id}`}>
                  <span className="related-icon"><BriefcaseBusiness size={16} aria-hidden="true" /></span>
                  <span className="related-copy">
                    <strong>Application</strong>
                    <small>Applied {formatDate(application.appliedAt)}</small>
                  </span>
                  <span className={`status-pill status-${application.stage}`}>{application.stage}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
      {editing && <JobFormDialog job={job} onClose={() => setEditing(false)} onSaved={(updated) => {
        setDetail((current) => ({ ...current, job: updated }))
        setEditing(false)
      }} />}
      {confirmDelete && (
        <ConfirmDialog
          title="Delete job?"
          message="This action cannot be undone. Jobs with applications cannot be deleted."
          busy={deleting}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  )
}
