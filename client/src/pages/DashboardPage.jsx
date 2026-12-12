import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  CircleDot,
  ClipboardList,
  Plus,
  UserRound,
  UsersRound,
  Workflow,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import api, { getApiError } from '../api/http.js'
import { formatDate } from '../api/records.js'
import { EmptyState, ErrorState } from '../components/Feedback.jsx'

const stages = [
  { key: 'new', label: 'New', color: '#9098ad' },
  { key: 'screening', label: 'Screening', color: '#8c7bd0' },
  { key: 'interview', label: 'Interview', color: '#d59b3e' },
  { key: 'offer', label: 'Offer', color: '#45a98c' },
  { key: 'hired', label: 'Hired', color: '#278c6e' },
  { key: 'rejected', label: 'Rejected', color: '#d36b7b' },
]

const activityIcons = {
  candidate: UserRound,
  job: BriefcaseBusiness,
  application: ClipboardList,
}

function totalFrom(response) {
  return response.data.pagination.total
}

function activityHref(activity) {
  if (activity.type.endsWith('.deleted') || activity.type.endsWith('.archived')) return null
  const paths = {
    candidate: '/candidates',
    job: '/jobs',
    application: '/applications',
  }
  return paths[activity.entityType]
    ? `${paths[activity.entityType]}/${activity.entityId}`
    : null
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    const stagesQuery = stages.map(({ key }) => api.get('/applications', { params: { stage: key, page: 1, limit: 1 } }))
    Promise.all([
      api.get('/candidates', { params: { page: 1, limit: 1 } }),
      api.get('/jobs', { params: { status: 'open', page: 1, limit: 1 } }),
      api.get('/applications', { params: { page: 1, limit: 1 } }),
      ...stagesQuery,
      api.get('/activities', { params: { page: 1, limit: 6 } }),
    ])
      .then(([candidates, jobs, applications, ...rest]) => {
        if (!active) return
        const activityResponse = rest.pop()
        const stageResponses = rest
        setDashboard({
          candidates: totalFrom(candidates),
          jobs: totalFrom(jobs),
          applications: totalFrom(applications),
          pipeline: stages.map((stage, index) => ({
            ...stage,
            total: totalFrom(stageResponses[index]),
          })),
          activities: activityResponse.data.data,
        })
        setErrorMessage('')
      })
      .catch((error) => {
        if (active) setErrorMessage(getApiError(error).message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [reloadKey])

  function reload() {
    setLoading(true)
    setErrorMessage('')
    setReloadKey((key) => key + 1)
  }

  if (errorMessage) {
    return (
      <div className="dashboard-page">
        <ErrorState message={errorMessage} onRetry={reload} />
      </div>
    )
  }

  if (loading || !dashboard) {
    return (
      <div className="dashboard-page">
        <div className="dashboard-heading">
          <div className="dashboard-title-skeleton" />
          <div className="dashboard-subtitle-skeleton" />
        </div>
        <div className="metric-grid" aria-label="Loading dashboard metrics">
          {Array.from({ length: 3 }, (_, index) => <div className="metric-skeleton" key={index} />)}
        </div>
        <div className="dashboard-lower-grid">
          <div className="dashboard-panel dashboard-panel-skeleton" />
          <div className="dashboard-panel dashboard-panel-skeleton" />
        </div>
      </div>
    )
  }

  const maxStageCount = Math.max(1, ...dashboard.pipeline.map(({ total }) => total))

  return (
    <div className="dashboard-page">
      <header className="dashboard-heading">
        <div>
          <span className="page-overline">YOUR WORKSPACE</span>
          <h1 className="page-title">Recruiting overview</h1>
          <p className="page-description">A clear view of your candidates, open roles, and hiring pipeline.</p>
        </div>
        <Link className="dashboard-period" to="/applications"><CalendarDays size={14} aria-hidden="true" /> View pipeline</Link>
      </header>

      <section className="metric-grid" aria-label="Recruitment metrics">
        <article className="metric-card">
          <span className="metric-icon metric-indigo"><UsersRound size={19} aria-hidden="true" /></span>
          <span className="metric-label">Total candidates</span>
          <strong>{dashboard.candidates.toLocaleString()}</strong>
          <Link to="/candidates">Browse candidate profiles <ArrowUpRight size={13} aria-hidden="true" /></Link>
        </article>
        <article className="metric-card">
          <span className="metric-icon metric-teal"><BriefcaseBusiness size={19} aria-hidden="true" /></span>
          <span className="metric-label">Active jobs</span>
          <strong>{dashboard.jobs.toLocaleString()}</strong>
          <Link to="/jobs">Open roles <ArrowUpRight size={13} aria-hidden="true" /></Link>
          <small className="metric-definition">Counts roles with open status.</small>
        </article>
        <article className="metric-card">
          <span className="metric-icon metric-amber"><Workflow size={19} aria-hidden="true" /></span>
          <span className="metric-label">Active applications</span>
          <strong>{dashboard.applications.toLocaleString()}</strong>
          <Link to="/applications">Review applications <ArrowUpRight size={13} aria-hidden="true" /></Link>
          <small className="metric-definition">Excludes archived applications.</small>
        </article>
      </section>

      <div className="dashboard-lower-grid">
        <section className="dashboard-panel pipeline-panel">
          <header className="dashboard-panel-heading">
            <div>
              <span className="panel-overline">HIRING FUNNEL</span>
              <h2>Pipeline by stage</h2>
            </div>
            <Link to="/applications" aria-label="View all applications"><ArrowUpRight size={17} aria-hidden="true" /></Link>
          </header>
          <div className="pipeline-chart" role="list" aria-label="Application counts by stage">
            {dashboard.pipeline.map((stage) => (
              <div className="pipeline-bar-row" role="listitem" key={stage.key}>
                <span className="pipeline-bar-label"><i style={{ backgroundColor: stage.color }} />{stage.label}</span>
                <span className="pipeline-track" aria-hidden="true">
                  <i style={{ width: `${(stage.total / maxStageCount) * 100}%`, backgroundColor: stage.color }} />
                </span>
                <strong>{stage.total.toLocaleString()}</strong>
              </div>
            ))}
          </div>
          <div className="pipeline-panel-footer">
            <span><CircleDot size={13} aria-hidden="true" /> Counts reflect active applications.</span>
            <Link to="/applications">Open pipeline <ArrowUpRight size={13} aria-hidden="true" /></Link>
          </div>
        </section>
        <section className="dashboard-panel activity-dashboard-panel">
          <header className="dashboard-panel-heading">
            <div>
              <span className="panel-overline">WORKSPACE UPDATES</span>
              <h2>Recent activity</h2>
            </div>
            <span className="activity-live">Latest</span>
          </header>
          {dashboard.activities.length === 0 ? (
            <div className="dashboard-empty-activity">
              <EmptyState title="No activity yet" description="Candidate, job, and application updates will appear here." />
            </div>
          ) : (
            <ol className="dashboard-activity-list">
              {dashboard.activities.map((activity) => {
                const Icon = activityIcons[activity.entityType] || CheckCircle2
                const href = activityHref(activity)
                return (
                  <li key={activity._id}>
                    <span className={`dashboard-activity-icon activity-${activity.entityType}`}><Icon size={15} aria-hidden="true" /></span>
                    <span className="dashboard-activity-copy">
                      <strong>{activity.summary}</strong>
                      <small>{activity.entityType} · {formatDate(activity.createdAt)}</small>
                    </span>
                    {href && <Link to={href} aria-label={`View ${activity.entityType} activity`}><ArrowUpRight size={14} aria-hidden="true" /></Link>}
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      </div>

      <section className="dashboard-quick-actions">
        <div><span className="quick-action-orb"><Plus size={16} aria-hidden="true" /></span><span><strong>Keep the momentum</strong><small>Update your talent workspace</small></span></div>
        <Link to="/candidates" className="quick-action-link"><UserRound size={15} aria-hidden="true" /> Candidates</Link>
        <Link to="/jobs" className="quick-action-link"><BriefcaseBusiness size={15} aria-hidden="true" /> Manage jobs</Link>
        <Link to="/applications" className="quick-action-link"><ClipboardList size={15} aria-hidden="true" /> Review pipeline</Link>
      </section>
    </div>
  )
}
