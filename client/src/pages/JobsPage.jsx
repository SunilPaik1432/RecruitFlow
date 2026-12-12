import { useEffect, useState } from 'react'
import { BriefcaseBusiness, MapPin, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import api, { getApiError } from '../api/http.js'
import { EmptyState, ErrorState, LoadingState } from '../components/Feedback.jsx'
import { ConfirmDialog, PageHeading, PaginationControls, SkillBadges } from '../components/RecordUi.jsx'
import JobFormDialog from './JobFormDialog.jsx'

const PAGE_SIZE = 8

export default function JobsPage() {
  const [jobs, setJobs] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [page, setPage] = useState(1)
  const [searchDraft, setSearchDraft] = useState('')
  const [statusDraft, setStatusDraft] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [formJob, setFormJob] = useState(undefined)
  const [deleteJob, setDeleteJob] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
    if (search) params.set('q', search)
    if (status) params.set('status', status)

    api.get(`/jobs?${params}`)
      .then(({ data }) => {
        if (!active) return
        setJobs(data.data)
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
  }, [page, search, status, refreshKey])

  function applyFilters(event) {
    event.preventDefault()
    setLoading(true)
    setErrorMessage('')
    setPage(1)
    setSearch(searchDraft.trim())
    setStatus(statusDraft)
    setRefreshKey((key) => key + 1)
  }

  function reload() {
    setLoading(true)
    setErrorMessage('')
    setRefreshKey((key) => key + 1)
  }

  function handleSaved() {
    setFormJob(undefined)
    setPage(1)
    setLoading(true)
    setErrorMessage('')
    setRefreshKey((key) => key + 1)
  }

  async function handleDelete() {
    if (!deleteJob) return
    setDeleting(true)
    try {
      await api.delete(`/jobs/${deleteJob._id}`)
      toast.success('Job deleted.')
      setDeleteJob(null)
      setPage(1)
      setLoading(true)
      setErrorMessage('')
      setRefreshKey((key) => key + 1)
    } catch (error) {
      toast.error(getApiError(error).message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="records-page">
      <PageHeading
        eyebrow="HIRING"
        title="Jobs"
        description="Manage open roles and the skills your team needs to hire for."
        action={(
          <button className="button button-primary" type="button" onClick={() => setFormJob(null)}>
            <Plus size={17} aria-hidden="true" />
            Create job
          </button>
        )}
      />
      <form className="filters-toolbar" onSubmit={applyFilters}>
        <label className="search-field">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search jobs"
            placeholder="Search title, department or location"
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
            maxLength={100}
          />
        </label>
        <label className="filter-field">
          <span>Status</span>
          <select aria-label="Filter jobs by status" value={statusDraft} onChange={(event) => setStatusDraft(event.target.value)}>
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="paused">Paused</option>
            <option value="closed">Closed</option>
          </select>
        </label>
        <button className="button button-secondary filter-submit" type="submit">Apply filters</button>
      </form>

      {errorMessage ? (
        <ErrorState message={errorMessage} onRetry={reload} />
      ) : loading ? (
        <LoadingState label="Loading jobs" />
      ) : jobs.length === 0 ? (
        <EmptyState
          title={search || status ? 'No matching jobs' : 'No jobs yet'}
          description={search || status ? 'Try a different search or status filter.' : 'Create your first role to start tracking applicants.'}
          action={!search && !status && (
            <button className="button button-primary" type="button" onClick={() => setFormJob(null)}>
              <Plus size={16} aria-hidden="true" /> Create job
            </button>
          )}
        />
      ) : (
        <div className="record-grid">
          {jobs.map((job) => (
            <article className="record-card" key={job._id}>
              <div className="record-card-header">
                <span className="record-avatar job-avatar"><BriefcaseBusiness size={18} aria-hidden="true" /></span>
                <div className="record-main-copy">
                  <Link className="record-title-link" to={`/jobs/${job._id}`}>{job.title}</Link>
                  <span className="record-subtitle">{job.department || 'Department not specified'}</span>
                </div>
                <span className={`status-pill status-${job.status}`}>{job.status}</span>
              </div>
              <div className="record-meta">
                {job.location && <span><MapPin size={14} aria-hidden="true" />{job.location}</span>}
                <span><BriefcaseBusiness size={14} aria-hidden="true" />{job.requiredSkills?.length || 0} required skills</span>
              </div>
              <SkillBadges skills={job.requiredSkills} emptyLabel="No required skills" />
              <div className="record-card-bottom">
                <Link className="record-card-link" to={`/jobs/${job._id}`}>View job details <span aria-hidden="true">→</span></Link>
                <div className="record-actions">
                  <button className="icon-button record-action" type="button" aria-label={`Edit ${job.title}`} onClick={() => setFormJob(job)}>
                    <Pencil size={16} aria-hidden="true" />
                  </button>
                  <button className="icon-button record-action danger-action" type="button" aria-label={`Delete ${job.title}`} onClick={() => setDeleteJob(job)}>
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {!errorMessage && pagination && jobs.length > 0 && (
        <PaginationControls
          pagination={pagination}
          loading={loading}
          onPageChange={(nextPage) => {
            setLoading(true)
            setPage(nextPage)
          }}
        />
      )}
      {formJob !== undefined && (
        <JobFormDialog job={formJob} onClose={() => setFormJob(undefined)} onSaved={handleSaved} />
      )}
      {deleteJob && (
        <ConfirmDialog
          title="Delete job?"
          message={`This will permanently remove “${deleteJob.title}”. Jobs with applications cannot be deleted.`}
          busy={deleting}
          onCancel={() => setDeleteJob(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  )
}
