import { useEffect, useState } from 'react'
import { ArrowLeft, BriefcaseBusiness, CalendarDays, Check, Clock3, Trash2, UserRound, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import api, { getApiError } from '../api/http.js'
import { formatDate, fullName } from '../api/records.js'
import { EmptyState, ErrorState, LoadingState } from '../components/Feedback.jsx'
import { ConfirmDialog, PageHeading, SkillBadges } from '../components/RecordUi.jsx'

const nextStages = {
  new: ['screening', 'rejected'],
  screening: ['interview', 'rejected'],
  interview: ['offer', 'rejected'],
  offer: ['hired', 'rejected'],
  hired: [],
  rejected: [],
}

export default function ApplicationDetailPage() {
  const { applicationId } = useParams()
  const navigate = useNavigate()
  const [detail, setDetail] = useState({ id: null, data: null, error: '', loading: true, match: null, matchError: '' })
  const [reloadKey, setReloadKey] = useState(0)
  const [nextStage, setNextStage] = useState('')
  const [changingStage, setChangingStage] = useState(false)
  const [confirmArchive, setConfirmArchive] = useState(false)
  const [archiving, setArchiving] = useState(false)

  useEffect(() => {
    let active = true
    api.get(`/applications/${applicationId}`)
      .then(({ data }) => {
        if (active) {
          setDetail((current) => ({ ...current, id: applicationId, data: data.data, error: '', loading: false }))
        }
      })
      .catch((error) => {
        if (active) {
          setDetail((current) => ({
            ...current,
            id: applicationId,
            data: null,
            error: getApiError(error).message,
            loading: false,
          }))
        }
      })
    api.get(`/applications/${applicationId}/match`)
      .then(({ data }) => {
        if (active) setDetail((current) => ({ ...current, match: data.data.match, matchError: '' }))
      })
      .catch((error) => {
        if (active) setDetail((current) => ({ ...current, match: null, matchError: getApiError(error).message }))
      })
    return () => { active = false }
  }, [applicationId, reloadKey])

  function reload() {
    setDetail((current) => ({ ...current, loading: true, error: '', matchError: '' }))
    setReloadKey((key) => key + 1)
  }

  async function handleStageChange(event) {
    event.preventDefault()
    if (!nextStage || !detail.data) return
    setChangingStage(true)
    try {
      const response = await api.patch(`/applications/${applicationId}/stage`, { stage: nextStage })
      setDetail((current) => ({
        ...current,
        data: { ...current.data, application: response.data.data },
      }))
      setNextStage('')
      toast.success(`Application moved to ${nextStage}.`)
      setReloadKey((key) => key + 1)
    } catch (error) {
      const apiError = getApiError(error)
      toast.error(apiError.message)
      if (apiError.status === 409) reload()
    } finally {
      setChangingStage(false)
    }
  }

  async function handleArchive() {
    setArchiving(true)
    try {
      await api.delete(`/applications/${applicationId}`)
      toast.success('Application archived.')
      navigate('/applications', { replace: true })
    } catch (error) {
      toast.error(getApiError(error).message)
    } finally {
      setArchiving(false)
      setConfirmArchive(false)
    }
  }

  if (detail.id !== applicationId || detail.loading) return <LoadingState label="Loading application details" />
  if (detail.error) return <ErrorState message={detail.error} onRetry={reload} />

  const { application, candidate, job, activities } = detail.data
  const transitions = nextStages[application.stage] || []

  return (
    <div className="records-page">
      <Link className="back-link" to="/applications"><ArrowLeft size={15} aria-hidden="true" /> Back to applications</Link>
      <PageHeading
        eyebrow="APPLICATION DETAILS"
        title={`${fullName(candidate)} · ${job.title}`}
        description={`Applied ${formatDate(application.appliedAt)}${application.source ? ` via ${application.source}` : ''}`}
        action={(
          <div className="heading-actions">
            <span className={`status-pill status-${application.stage}`}>{application.stage}</span>
            <button className="button button-danger-outline" type="button" onClick={() => setConfirmArchive(true)}>
              <Trash2 size={15} aria-hidden="true" /> Archive
            </button>
          </div>
        )}
      />
      <div className="application-detail-grid">
        <div className="application-detail-main">
          <section className="detail-panel">
            <header className="detail-panel-heading section-heading-row">
              <div>
                <h2>Candidate and role</h2>
                <p>Applicant context for this opening</p>
              </div>
            </header>
            <div className="application-party-grid">
              <Link className="application-party" to={`/candidates/${candidate._id}`}>
                <span className="record-avatar"><UserRound size={18} aria-hidden="true" /></span>
                <span><small>CANDIDATE</small><strong>{fullName(candidate)}</strong><em>{candidate.email}</em></span>
              </Link>
              <Link className="application-party" to={`/jobs/${job._id}`}>
                <span className="record-avatar job-avatar"><BriefcaseBusiness size={18} aria-hidden="true" /></span>
                <span><small>JOB</small><strong>{job.title}</strong><em>{job.department || job.location || 'View role details'}</em></span>
              </Link>
            </div>
            <div className="detail-section">
              <h3>Candidate skills</h3>
              <SkillBadges skills={candidate.skills} />
            </div>
            <div className="detail-section">
              <h3>Required job skills</h3>
              <SkillBadges skills={job.requiredSkills} emptyLabel="No required skills defined" />
            </div>
            <form className="stage-update-form" onSubmit={handleStageChange}>
              <div>
                <h3>Update pipeline stage</h3>
                <p>Only valid next steps are available.</p>
              </div>
              {transitions.length ? (
                <div className="stage-update-controls">
                  <label className="sr-only" htmlFor="next-stage">Next application stage</label>
                  <select id="next-stage" value={nextStage} onChange={(event) => setNextStage(event.target.value)} required>
                    <option value="">Choose next stage</option>
                    {transitions.map((stage) => <option value={stage} key={stage}>{stage}</option>)}
                  </select>
                  <button className="button button-primary" type="submit" disabled={changingStage || !nextStage}>
                    {changingStage ? 'Updating…' : 'Update stage'}
                  </button>
                </div>
              ) : (
                <span className="terminal-stage-message">This application is in a final stage.</span>
              )}
            </form>
          </section>
          <section className="detail-panel match-panel">
            <header className="detail-panel-heading section-heading-row">
              <div>
                <h2>Skill match</h2>
                <p>Explainable comparison against the job’s required skills</p>
              </div>
              <span className="match-spark" aria-hidden="true">✦</span>
            </header>
            {detail.matchError ? (
              <div className="inline-error" role="alert">{detail.matchError}</div>
            ) : detail.match ? (
              <>
                <div className="match-score-row">
                  <div className="match-score">
                    {detail.match.score === null ? '—' : `${detail.match.score}%`}
                    <small>{detail.match.score === null ? 'Score unavailable' : 'required-skill match'}</small>
                  </div>
                  {detail.match.score !== null && (
                    <div className="match-progress" role="progressbar" aria-label="Required skill match score" aria-valuemin="0" aria-valuemax="100" aria-valuenow={detail.match.score}>
                      <span style={{ width: `${detail.match.score}%` }} />
                    </div>
                  )}
                </div>
                {detail.match.reason && <p className="match-reason">{detail.match.reason}</p>}
                <div className="match-columns">
                  <div><h3><Check size={14} aria-hidden="true" /> Matched skills</h3><SkillBadges skills={detail.match.matchedSkills} emptyLabel="No required skills matched" /></div>
                  <div><h3><X size={14} aria-hidden="true" /> Missing skills</h3><SkillBadges skills={detail.match.missingSkills} emptyLabel="No missing required skills" /></div>
                </div>
                <p className="algorithm-note">Method: {detail.match.algorithm}</p>
              </>
            ) : <LoadingState label="Calculating skill match" />}
          </section>
        </div>
        <section className="detail-panel activity-panel">
          <header className="detail-panel-heading">
            <span className="activity-heading-icon"><Clock3 size={17} aria-hidden="true" /></span>
            <div><h2>Activity history</h2><p>Recent actions on this application</p></div>
          </header>
          {!activities.length ? (
            <EmptyState title="No activity yet" description="Application updates will appear here." />
          ) : (
            <ol className="activity-timeline">
              {activities.map((activity) => (
                <li key={activity._id}>
                  <span className={`activity-event-icon ${activity.type.endsWith('archived') ? 'archived' : ''}`} aria-hidden="true">
                    {activity.type.endsWith('archived') ? <X size={13} /> : <Check size={13} />}
                  </span>
                  <div className="activity-event-copy">
                    <strong>{activity.summary}</strong>
                    <small><CalendarDays size={12} aria-hidden="true" />{formatDate(activity.createdAt)}</small>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
      {confirmArchive && (
        <ConfirmDialog
          title="Archive application?"
          message="The application will be removed from active pipeline views. This does not delete the candidate or job."
          confirmLabel="Archive application"
          busy={archiving}
          onCancel={() => setConfirmArchive(false)}
          onConfirm={handleArchive}
        />
      )}
    </div>
  )
}
