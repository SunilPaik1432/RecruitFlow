import { useEffect, useState } from 'react'
import { BriefcaseBusiness, Mail, MapPin, Pencil, Plus, Search, Trash2, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import api, { getApiError } from '../api/http.js'
import { fullName } from '../api/records.js'
import { EmptyState, ErrorState, LoadingState } from '../components/Feedback.jsx'
import { ConfirmDialog, PageHeading, PaginationControls, SkillBadges } from '../components/RecordUi.jsx'
import CandidateFormDialog from './CandidateFormDialog.jsx'

const PAGE_SIZE = 8

export default function CandidatesPage() {
  const [candidates, setCandidates] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [page, setPage] = useState(1)
  const [searchDraft, setSearchDraft] = useState('')
  const [skillDraft, setSkillDraft] = useState('')
  const [search, setSearch] = useState('')
  const [skill, setSkill] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [formCandidate, setFormCandidate] = useState(undefined)
  const [deleteCandidate, setDeleteCandidate] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
    if (search) params.set('q', search)
    if (skill) params.set('skill', skill)

    api.get(`/candidates?${params}`)
      .then(({ data }) => {
        if (!active) return
        setCandidates(data.data)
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
  }, [page, search, skill, refreshKey])

  function applyFilters(event) {
    event.preventDefault()
    setLoading(true)
    setErrorMessage('')
    setPage(1)
    setSearch(searchDraft.trim())
    setSkill(skillDraft.trim())
    setRefreshKey((key) => key + 1)
  }

  function reload() {
    setLoading(true)
    setErrorMessage('')
    setRefreshKey((key) => key + 1)
  }

  function handleSaved() {
    setFormCandidate(undefined)
    setPage(1)
    setLoading(true)
    setErrorMessage('')
    setRefreshKey((key) => key + 1)
  }

  async function handleDelete() {
    if (!deleteCandidate) return
    setDeleting(true)
    try {
      await api.delete(`/candidates/${deleteCandidate._id}`)
      toast.success('Candidate deleted.')
      setDeleteCandidate(null)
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
        eyebrow="PEOPLE"
        title="Candidates"
        description="Keep candidate profiles, skills, and recruiter notes in one place."
        action={(
          <button className="button button-primary" type="button" onClick={() => setFormCandidate(null)}>
            <Plus size={17} aria-hidden="true" />
            Add candidate
          </button>
        )}
      />
      <form className="filters-toolbar" onSubmit={applyFilters}>
        <label className="search-field">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search candidates"
            placeholder="Search name, email or location"
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
            maxLength={100}
          />
        </label>
        <label className="filter-field">
          <span>Skill</span>
          <input
            aria-label="Filter by skill"
            placeholder="e.g. React"
            value={skillDraft}
            onChange={(event) => setSkillDraft(event.target.value)}
            maxLength={50}
          />
        </label>
        <button className="button button-secondary filter-submit" type="submit">Apply filters</button>
      </form>

      {errorMessage ? (
        <ErrorState message={errorMessage} onRetry={reload} />
      ) : loading ? (
        <LoadingState label="Loading candidates" />
      ) : candidates.length === 0 ? (
        <EmptyState
          title={search || skill ? 'No matching candidates' : 'No candidates yet'}
          description={search || skill ? 'Try another search or clear the filters.' : 'Add your first candidate to start building a talent pool.'}
          action={!search && !skill && (
            <button className="button button-primary" type="button" onClick={() => setFormCandidate(null)}>
              <Plus size={16} aria-hidden="true" /> Add candidate
            </button>
          )}
        />
      ) : (
        <div className="record-grid">
          {candidates.map((candidate) => (
            <article className="record-card" key={candidate._id}>
              <div className="record-card-header">
                <span className="record-avatar"><UserRound size={19} aria-hidden="true" /></span>
                <div className="record-main-copy">
                  <Link className="record-title-link" to={`/candidates/${candidate._id}`}>{fullName(candidate)}</Link>
                  <span className="record-subtitle"><Mail size={13} aria-hidden="true" />{candidate.email}</span>
                </div>
                <div className="record-actions">
                  <button className="icon-button record-action" type="button" aria-label={`Edit ${fullName(candidate)}`} onClick={() => setFormCandidate(candidate)}>
                    <Pencil size={16} aria-hidden="true" />
                  </button>
                  <button className="icon-button record-action danger-action" type="button" aria-label={`Delete ${fullName(candidate)}`} onClick={() => setDeleteCandidate(candidate)}>
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="record-meta">
                {candidate.location && <span><MapPin size={14} aria-hidden="true" />{candidate.location}</span>}
                {candidate.experienceYears !== undefined && <span><BriefcaseBusiness size={14} aria-hidden="true" />{candidate.experienceYears} years’ experience</span>}
              </div>
              <SkillBadges skills={candidate.skills} />
              <Link className="record-card-link" to={`/candidates/${candidate._id}`}>View candidate profile <span aria-hidden="true">→</span></Link>
            </article>
          ))}
        </div>
      )}
      {!errorMessage && pagination && candidates.length > 0 && (
        <PaginationControls
          pagination={pagination}
          loading={loading}
          onPageChange={(nextPage) => {
            setLoading(true)
            setPage(nextPage)
          }}
        />
      )}
      {formCandidate !== undefined && (
        <CandidateFormDialog candidate={formCandidate} onClose={() => setFormCandidate(undefined)} onSaved={handleSaved} />
      )}
      {deleteCandidate && (
        <ConfirmDialog
          title="Delete candidate?"
          message={`This will permanently remove ${fullName(deleteCandidate)}. Candidates with applications cannot be deleted.`}
          busy={deleting}
          onCancel={() => setDeleteCandidate(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  )
}
