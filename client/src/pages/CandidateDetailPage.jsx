import { useEffect, useState } from 'react'
import { ArrowLeft, BriefcaseBusiness, CalendarDays, Mail, MapPin, Pencil, Phone, Trash2, UserRound } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import api, { getApiError } from '../api/http.js'
import { formatDate, fullName } from '../api/records.js'
import { EmptyState, ErrorState, LoadingState } from '../components/Feedback.jsx'
import { ConfirmDialog, PageHeading, SkillBadges } from '../components/RecordUi.jsx'
import CandidateFormDialog from './CandidateFormDialog.jsx'

export default function CandidateDetailPage() {
  const { candidateId } = useParams()
  const navigate = useNavigate()
  const [detail, setDetail] = useState({ id: null, candidate: null, applications: [], error: '', loading: true })
  const [reloadKey, setReloadKey] = useState(0)
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    api.get(`/candidates/${candidateId}`)
      .then(({ data }) => {
        if (active) {
          setDetail({
            id: candidateId,
            candidate: data.data.candidate,
            applications: data.data.applications,
            error: '',
            loading: false,
          })
        }
      })
      .catch((error) => {
        if (active) {
          setDetail({
            id: candidateId,
            candidate: null,
            applications: [],
            error: getApiError(error).message,
            loading: false,
          })
        }
      })
    return () => { active = false }
  }, [candidateId, reloadKey])

  function reload() {
    setDetail((current) => ({ ...current, loading: true, error: '' }))
    setReloadKey((key) => key + 1)
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      await api.delete(`/candidates/${candidateId}`)
      toast.success('Candidate deleted.')
      navigate('/candidates', { replace: true })
    } catch (error) {
      toast.error(getApiError(error).message)
    } finally {
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  if (detail.id !== candidateId || detail.loading) return <LoadingState label="Loading candidate profile" />
  if (detail.error) return <ErrorState message={detail.error} onRetry={reload} />

  const candidate = detail.candidate
  const applications = detail.applications

  return (
    <div className="records-page">
      <Link className="back-link" to="/candidates"><ArrowLeft size={15} aria-hidden="true" /> Back to candidates</Link>
      <PageHeading
        eyebrow="CANDIDATE PROFILE"
        title={fullName(candidate)}
        description="Review candidate details, skills, and active applications."
        action={(
          <div className="heading-actions">
            <button className="button button-secondary" type="button" onClick={() => setEditing(true)}>
              <Pencil size={15} aria-hidden="true" /> Edit profile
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
            <span className="record-avatar detail-avatar"><UserRound size={20} aria-hidden="true" /></span>
            <div>
              <h2>Contact information</h2>
              <p>Candidate profile details</p>
            </div>
          </header>
          <div className="detail-fields">
            <div className="detail-field"><span>Email</span><a href={`mailto:${candidate.email}`}><Mail size={15} aria-hidden="true" />{candidate.email}</a></div>
            <div className="detail-field"><span>Phone</span><div>{candidate.phone ? <><Phone size={15} aria-hidden="true" />{candidate.phone}</> : 'Not provided'}</div></div>
            <div className="detail-field"><span>Location</span><div>{candidate.location ? <><MapPin size={15} aria-hidden="true" />{candidate.location}</> : 'Not provided'}</div></div>
            <div className="detail-field"><span>Experience</span><div><BriefcaseBusiness size={15} aria-hidden="true" />{candidate.experienceYears === undefined ? 'Not provided' : `${candidate.experienceYears} years`}</div></div>
            <div className="detail-field"><span>Added</span><div><CalendarDays size={15} aria-hidden="true" />{formatDate(candidate.createdAt)}</div></div>
          </div>
          <div className="detail-section">
            <h3>Skills</h3>
            <SkillBadges skills={candidate.skills} />
          </div>
          {candidate.notes && (
            <div className="detail-section">
              <h3>Recruiter notes</h3>
              <p className="notes-copy">{candidate.notes}</p>
            </div>
          )}
        </section>
        <section className="detail-panel">
          <header className="detail-panel-heading section-heading-row">
            <div>
              <h2>Applications</h2>
              <p>Recent roles this candidate is being considered for</p>
            </div>
            <span className="count-badge">{applications.length}</span>
          </header>
          {applications.length === 0 ? (
            <EmptyState title="No applications yet" description="This candidate hasn’t been linked to a role." />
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
      {editing && <CandidateFormDialog candidate={candidate} onClose={() => setEditing(false)} onSaved={(updated) => {
        setDetail((current) => ({ ...current, candidate: updated }))
        setEditing(false)
      }} />}
      {confirmDelete && (
        <ConfirmDialog
          title="Delete candidate?"
          message="This action cannot be undone. Candidates with applications cannot be deleted."
          busy={deleting}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  )
}
