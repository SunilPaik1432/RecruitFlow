import { useEffect, useState } from 'react'
import { Search, Send } from 'lucide-react'
import toast from 'react-hot-toast'
import api, { getApiError } from '../api/http.js'
import { fullName } from '../api/records.js'
import { LoadingState } from '../components/Feedback.jsx'
import { RecordDialog } from '../components/RecordUi.jsx'

export default function ApplicationFormDialog({ onClose, onSaved }) {
  const [candidates, setCandidates] = useState([])
  const [jobs, setJobs] = useState([])
  const [candidateQuery, setCandidateQuery] = useState('')
  const [jobQuery, setJobQuery] = useState('')
  const [candidateId, setCandidateId] = useState('')
  const [jobId, setJobId] = useState('')
  const [source, setSource] = useState('')
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState('')
  const [saving, setSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/candidates?limit=100'),
      api.get('/jobs?status=open&limit=100'),
    ])
      .then(([candidateResponse, jobResponse]) => {
        if (!active) return
        setCandidates(candidateResponse.data.data)
        setJobs(jobResponse.data.data)
      })
      .catch((error) => {
        if (active) setErrorMessage(getApiError(error).message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  async function searchRecords(type) {
    setErrorMessage('')
    setSearching(type)
    const query = type === 'candidate' ? candidateQuery.trim() : jobQuery.trim()
    try {
      const response = type === 'candidate'
        ? await api.get('/candidates', { params: { q: query, limit: 100 } })
        : await api.get('/jobs', { params: { q: query, status: 'open', limit: 100 } })
      if (type === 'candidate') {
        setCandidates(response.data.data)
        setCandidateId('')
      } else {
        setJobs(response.data.data)
        setJobId('')
      }
    } catch (error) {
      setErrorMessage(getApiError(error).message)
    } finally {
      setSearching('')
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setSaving(true)
    try {
      const response = await api.post('/applications', {
        candidateId,
        jobId,
        ...(source.trim() ? { source: source.trim() } : {}),
      })
      toast.success('Application created.')
      onSaved(response.data.data)
    } catch (error) {
      setErrorMessage(getApiError(error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <RecordDialog title="Create application" labelledBy="application-dialog-title" onClose={onClose}>
      <form className="record-form" onSubmit={handleSubmit}>
        {errorMessage && <div className="form-alert" role="alert">{errorMessage}</div>}
        {loading ? (
          <LoadingState label="Loading candidates and open jobs" />
        ) : (
          <>
            <section className="selector-section">
              <h3>Candidate <b aria-hidden="true">*</b></h3>
              <div className="selector-search">
                <input
                  type="search"
                  aria-label="Search candidates to apply"
                  placeholder="Search candidates by name or email"
                  value={candidateQuery}
                  onChange={(event) => setCandidateQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      searchRecords('candidate')
                    }
                  }}
                  maxLength={100}
                />
                <button className="icon-button selector-search-button" type="button" onClick={() => searchRecords('candidate')} disabled={searching === 'candidate'} aria-label="Search candidates">
                  <Search size={16} aria-hidden="true" />
                </button>
              </div>
              <select aria-label="Select candidate" value={candidateId} onChange={(event) => setCandidateId(event.target.value)} required>
                <option value="">Choose a candidate</option>
                {candidates.map((candidate) => (
                  <option value={candidate._id} key={candidate._id}>{fullName(candidate)} · {candidate.email}</option>
                ))}
              </select>
              {candidates.length === 0 && <small>No candidates found. Add candidates first.</small>}
            </section>
            <section className="selector-section">
              <h3>Open job <b aria-hidden="true">*</b></h3>
              <div className="selector-search">
                <input
                  type="search"
                  aria-label="Search open jobs"
                  placeholder="Search open jobs by title"
                  value={jobQuery}
                  onChange={(event) => setJobQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      searchRecords('job')
                    }
                  }}
                  maxLength={100}
                />
                <button className="icon-button selector-search-button" type="button" onClick={() => searchRecords('job')} disabled={searching === 'job'} aria-label="Search open jobs">
                  <Search size={16} aria-hidden="true" />
                </button>
              </div>
              <select aria-label="Select open job" value={jobId} onChange={(event) => setJobId(event.target.value)} required>
                <option value="">Choose an open role</option>
                {jobs.map((job) => (
                  <option value={job._id} key={job._id}>{job.title}{job.department ? ` · ${job.department}` : ''}</option>
                ))}
              </select>
              {jobs.length === 0 && <small>No open jobs found. Create or reopen a job first.</small>}
            </section>
            <label className="form-field">
              <span>Source</span>
              <input name="source" value={source} onChange={(event) => setSource(event.target.value)} maxLength={100} placeholder="Referral, careers page, etc." />
            </label>
            <p className="form-footnote">The application starts in the “new” stage. Duplicate applications are prevented.</p>
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={saving || !candidateId || !jobId || Boolean(searching)}>
                <Send size={15} aria-hidden="true" />
                {saving ? 'Creating…' : 'Create application'}
              </button>
            </div>
          </>
        )}
      </form>
    </RecordDialog>
  )
}
