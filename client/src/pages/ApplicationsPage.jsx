import { useEffect, useState } from 'react'
import { ArrowRight, BriefcaseBusiness, CalendarDays, Plus, Search, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import api, { getApiError } from '../api/http.js'
import { formatDate, fullName } from '../api/records.js'
import { EmptyState, ErrorState, LoadingState } from '../components/Feedback.jsx'
import { PageHeading, PaginationControls } from '../components/RecordUi.jsx'
import ApplicationFormDialog from './ApplicationFormDialog.jsx'

const PAGE_SIZE = 8
const stages = ['all', 'new', 'screening', 'interview', 'offer', 'hired', 'rejected']

export default function ApplicationsPage() {
  const [applications, setApplications] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [stage, setStage] = useState('all')
  const [searchDraft, setSearchDraft] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
    if (stage !== 'all') params.set('stage', stage)
    if (search) params.set('q', search)

    api.get(`/applications?${params}`)
      .then(async ({ data }) => {
        const detailed = await Promise.all(data.data.map(async (application) => {
          try {
            const response = await api.get(`/applications/${application._id}`)
            return { ...application, candidate: response.data.data.candidate, job: response.data.data.job }
          } catch (error) {
            return { ...application, detailError: getApiError(error).message }
          }
        }))
        if (!active) return
        setApplications(detailed)
        setPagination(data.pagination)
        setErrorMessage('')
      })
      .catch((error) => {
        if (active) setErrorMessage(getApiError(error).message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [page, stage, search, refreshKey])

  function applySearch(event) {
    event.preventDefault()
    setLoading(true)
    setErrorMessage('')
    setPage(1)
    setSearch(searchDraft.trim())
    setRefreshKey((key) => key + 1)
  }

  function changeStage(nextStage) {
    if (stage === nextStage) return
    setLoading(true)
    setErrorMessage('')
    setPage(1)
    setStage(nextStage)
  }

  function reload() {
    setLoading(true)
    setErrorMessage('')
    setRefreshKey((key) => key + 1)
  }

  function handleCreated() {
    setCreateOpen(false)
    setPage(1)
    setStage('all')
    setLoading(true)
    setRefreshKey((key) => key + 1)
  }

  return (
    <div className="records-page">
      <PageHeading
        eyebrow="PIPELINE"
        title="Applications"
        description="Track candidates through each step of the hiring process."
        action={(
          <button className="button button-primary" type="button" onClick={() => setCreateOpen(true)}>
            <Plus size={17} aria-hidden="true" /> New application
          </button>
        )}
      />
      <div className="pipeline-tabs" role="group" aria-label="Filter applications by stage">
        {stages.map((option) => (
          <button
            type="button"
            className={`pipeline-tab${stage === option ? ' active' : ''}`}
            aria-pressed={stage === option}
            key={option}
            onClick={() => changeStage(option)}
          >
            {option === 'all' ? 'All applications' : option}
          </button>
        ))}
      </div>
      <form className="filters-toolbar" onSubmit={applySearch}>
        <label className="search-field">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search applications"
            placeholder="Search candidates or job titles"
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
            maxLength={100}
          />
        </label>
        <button className="button button-secondary filter-submit" type="submit">Search pipeline</button>
      </form>

      {errorMessage ? (
        <ErrorState message={errorMessage} onRetry={reload} />
      ) : loading ? (
        <LoadingState label="Loading applications" />
      ) : applications.length === 0 ? (
        <EmptyState
          title={search || stage !== 'all' ? 'No applications in this view' : 'Your pipeline is clear'}
          description={search || stage !== 'all' ? 'Adjust the search or choose a different stage.' : 'Create an application to begin tracking a candidate for an open role.'}
          action={stage === 'all' && !search && (
            <button className="button button-primary" type="button" onClick={() => setCreateOpen(true)}>
              <Plus size={16} aria-hidden="true" /> New application
            </button>
          )}
        />
      ) : (
        <div className="application-list">
          {applications.map((application) => (
            <article className="application-row" key={application._id}>
              <span className="application-mark"><UserRound size={18} aria-hidden="true" /></span>
              <div className="application-person">
                <Link to={`/applications/${application._id}`} className="application-name">
                  {application.candidate ? fullName(application.candidate) : 'Candidate details unavailable'}
                </Link>
                <span>{application.candidate?.email || 'Profile may no longer be available'}</span>
                {application.detailError && <span className="application-detail-error" role="alert">{application.detailError}</span>}
              </div>
              <div className="application-job">
                <BriefcaseBusiness size={15} aria-hidden="true" />
                <span>{application.job?.title || 'Job details unavailable'}</span>
              </div>
              <span className={`status-pill status-${application.stage}`}>{application.stage}</span>
              <span className="application-date"><CalendarDays size={14} aria-hidden="true" />{formatDate(application.appliedAt)}</span>
              <Link className="application-open" aria-label={`View application for ${application.candidate ? fullName(application.candidate) : 'candidate'}`} to={`/applications/${application._id}`}>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </article>
          ))}
        </div>
      )}
      {!errorMessage && pagination && applications.length > 0 && (
        <PaginationControls
          pagination={pagination}
          loading={loading}
          onPageChange={(nextPage) => {
            setLoading(true)
            setPage(nextPage)
          }}
        />
      )}
      {createOpen && <ApplicationFormDialog onClose={() => setCreateOpen(false)} onSaved={handleCreated} />}
    </div>
  )
}
