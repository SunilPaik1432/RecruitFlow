import { useEffect, useState } from 'react'
import { ArrowLeft, Search, Sparkles, UserRound } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import api, { getApiError } from '../api/http.js'
import { fullName } from '../api/records.js'
import { EmptyState, ErrorState, LoadingState } from '../components/Feedback.jsx'
import { PageHeading, PaginationControls, SkillBadges } from '../components/RecordUi.jsx'

const PAGE_SIZE = 8

export default function JobMatchesPage() {
  const { jobId } = useParams()
  const [results, setResults] = useState([])
  const [job, setJob] = useState(null)
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [searchDraft, setSearchDraft] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
    if (search) params.set('q', search)
    api.get(`/jobs/${jobId}/matches?${params}`)
      .then(async ({ data }) => {
        const jobResponse = await api.get(`/jobs/${jobId}`)
        if (!active) return
        setResults(data.data)
        setPagination(data.pagination)
        setJob(jobResponse.data.data.job)
        setErrorMessage('')
      })
      .catch((error) => {
        if (active) setErrorMessage(getApiError(error).message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [jobId, page, search, refreshKey])

  function applySearch(event) {
    event.preventDefault()
    setLoading(true)
    setErrorMessage('')
    setPage(1)
    setSearch(searchDraft.trim())
    setRefreshKey((key) => key + 1)
  }

  function reload() {
    setLoading(true)
    setErrorMessage('')
    setRefreshKey((key) => key + 1)
  }

  return (
    <div className="records-page">
      <Link className="back-link" to={`/jobs/${jobId}`}><ArrowLeft size={15} aria-hidden="true" /> Back to job</Link>
      <PageHeading
        eyebrow="SMART MATCHING"
        title={job ? `${job.title} candidates` : 'Candidate matches'}
        description="Review a deterministic, required-skill comparison. Scores are based only on skills listed in candidate profiles."
      />
      {job && (
        <section className="match-explainer">
          <span className="match-explainer-icon"><Sparkles size={18} aria-hidden="true" /></span>
          <div><strong>Required skills</strong><SkillBadges skills={job.requiredSkills} emptyLabel="No required skills defined; scores are unavailable." /></div>
          <span className="algorithm-note">required-skill-overlap-v1</span>
        </section>
      )}
      <form className="filters-toolbar" onSubmit={applySearch}>
        <label className="search-field">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search candidates for this job"
            placeholder="Search candidates by name or location"
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
            maxLength={100}
          />
        </label>
        <button className="button button-secondary filter-submit" type="submit">Search candidates</button>
      </form>
      {errorMessage ? (
        <ErrorState message={errorMessage} onRetry={reload} />
      ) : loading ? (
        <LoadingState label="Calculating candidate matches" />
      ) : results.length === 0 ? (
        <EmptyState title="No candidates to compare" description={search ? 'Try another search.' : 'Add candidates to the workspace to see skill comparisons.'} />
      ) : (
        <div className="match-results">
          {results.map(({ candidate, match }) => (
            <article className="match-result-card" key={candidate._id}>
              <div className="match-result-person">
                <span className="record-avatar"><UserRound size={18} aria-hidden="true" /></span>
                <div><Link to={`/candidates/${candidate._id}`}>{fullName(candidate)}</Link><small>{candidate.location || 'Location not provided'}{candidate.experienceYears !== undefined ? ` · ${candidate.experienceYears} years’ experience` : ''}</small></div>
              </div>
              <div className={`match-result-score${match.score === null ? ' unavailable' : ''}`}>
                <strong>{match.score === null ? '—' : `${match.score}%`}</strong>
                <span>{match.score === null ? 'Score unavailable' : 'match'}</span>
              </div>
              <div className="match-result-skills">
                <span>Matched</span><SkillBadges skills={match.matchedSkills} emptyLabel="None" />
              </div>
              <div className="match-result-skills">
                <span>Missing</span><SkillBadges skills={match.missingSkills} emptyLabel={match.reason || 'None'} />
              </div>
              <Link className="button button-secondary match-review" to={`/candidates/${candidate._id}`}>View profile <span aria-hidden="true">→</span></Link>
            </article>
          ))}
        </div>
      )}
      {!errorMessage && pagination && results.length > 0 && (
        <PaginationControls
          pagination={pagination}
          loading={loading}
          onPageChange={(nextPage) => {
            setLoading(true)
            setPage(nextPage)
          }}
        />
      )}
    </div>
  )
}
