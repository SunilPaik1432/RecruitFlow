import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useContext } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import api from '../api/http.js'
import { AuthContext } from '../auth/AuthContext.js'
import { AuthProvider } from '../auth/AuthProvider.jsx'
import { useAuth } from '../auth/useAuth.js'
import { ProtectedRoute } from '../auth/RouteGuards.jsx'
import ApplicationDetailPage from '../pages/ApplicationDetailPage.jsx'
import CandidateFormDialog from '../pages/CandidateFormDialog.jsx'
import CandidatesPage from '../pages/CandidatesPage.jsx'
import DashboardPage from '../pages/DashboardPage.jsx'
import RegisterPage from '../pages/RegisterPage.jsx'

vi.mock('../api/http.js', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  refreshCsrfToken: vi.fn().mockResolvedValue('test-csrf-token'),
  getApiError: vi.fn((error) => error?.apiError || {
    status: error?.status ?? null,
    code: error?.code || 'NETWORK_ERROR',
    message: error?.message || 'Unable to reach RecruitFlow.',
    details: [],
  }),
}))

vi.mock('../auth/useAuth.js', () => ({
  useAuth: vi.fn(),
}))

function applicationDetail(match, stage = 'new') {
  return {
    data: {
      data: {
        application: {
          _id: 'application-1',
          stage,
          appliedAt: '2025-01-02T00:00:00.000Z',
        },
        candidate: {
          _id: 'candidate-1',
          firstName: 'Jordan',
          lastName: 'Kim',
          email: 'jordan@example.test',
          skills: ['React'],
        },
        job: {
          _id: 'job-1',
          title: 'Frontend Engineer',
          requiredSkills: ['React', 'MongoDB'],
        },
        activities: [],
      },
    },
    match: { data: { data: { applicationId: 'application-1', match } } },
  }
}

function renderApplicationMatch(match) {
  const responses = applicationDetail(match)
  api.get.mockImplementation((url) => Promise.resolve(
    url.endsWith('/match') ? responses.match : responses,
  ))
  return render(
    <MemoryRouter initialEntries={['/applications/application-1']}>
      <Routes>
        <Route path="/applications/:applicationId" element={<ApplicationDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
})

beforeEach(() => {
  api.get.mockReset()
  api.post.mockReset()
  api.patch.mockReset()
  api.delete.mockReset()
  useAuth.mockReset()
})

describe('RecruitFlow frontend workflows', () => {
  it('redirects anonymous users away from protected pages', async () => {
    useAuth.mockReturnValue({ status: 'anonymous' })
    render(
      <MemoryRouter initialEntries={['/candidates']}>
        <Routes>
          <Route path="/candidates" element={<ProtectedRoute><p>Private candidates</p></ProtectedRoute>} />
          <Route path="/login" element={<p>Sign-in page</p>} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Sign-in page')).toBeInTheDocument()
    expect(screen.queryByText('Private candidates')).not.toBeInTheDocument()
  })

  it('clears the authenticated session after an API 401 event', async () => {
    api.get.mockResolvedValue({
      data: { data: { id: 'user-1', name: 'Riley Recruiter', email: 'riley@example.test' } },
    })
    function AuthStatus() {
      const auth = useContext(AuthContext)
      return <p>{auth.status}</p>
    }

    render(<AuthProvider><AuthStatus /></AuthProvider>)
    expect(await screen.findByText('authenticated')).toBeInTheDocument()
    act(() => window.dispatchEvent(new Event('recruitflow:session-expired')))
    expect(screen.getByText('anonymous')).toBeInTheDocument()
  })

  it('shows loading then an API-backed empty candidate state', async () => {
    let resolveRequest
    api.get.mockReturnValueOnce(new Promise((resolve) => { resolveRequest = resolve }))
    render(<MemoryRouter><CandidatesPage /></MemoryRouter>)

    expect(screen.getByRole('status', { name: 'Loading candidates' })).toBeInTheDocument()
    await act(async () => {
      resolveRequest({
        data: {
          data: [],
          pagination: { page: 1, limit: 8, total: 0, pages: 0 },
        },
      })
    })
    expect(await screen.findByText('No candidates yet')).toBeInTheDocument()
  })

  it('surfaces a candidate list error and retries the request', async () => {
    const user = userEvent.setup()
    api.get
      .mockRejectedValueOnce({ apiError: { status: 503, message: 'Recruitment service is unavailable.' } })
      .mockResolvedValueOnce({
        data: { data: [], pagination: { page: 1, limit: 8, total: 0, pages: 0 } },
      })
    render(<MemoryRouter><CandidatesPage /></MemoryRouter>)

    expect(await screen.findByText('Recruitment service is unavailable.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('No candidates yet')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledTimes(2)
  })

  it('validates registration password byte length before submitting', async () => {
    const user = userEvent.setup()
    const register = vi.fn()
    useAuth.mockReturnValue({ register })
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('Full name'), 'Riley Recruiter')
    await user.type(screen.getByLabelText('Work email'), 'riley@example.test')
    await user.type(screen.getByLabelText('Password'), 'é'.repeat(37))
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Password must be no more than 72 bytes.')
    expect(register).not.toHaveBeenCalled()
  })

  it('creates a candidate with validated form data', async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()
    const candidate = { _id: 'candidate-1', firstName: 'Ari', lastName: 'Stone' }
    api.post.mockResolvedValue({ data: { data: candidate } })
    render(<CandidateFormDialog onClose={vi.fn()} onSaved={onSaved} />)

    await user.type(screen.getByLabelText(/First name/), 'Ari')
    await user.type(screen.getByLabelText(/Last name/), 'Stone')
    await user.type(screen.getByLabelText(/Email/), 'ari@example.test')
    await user.type(screen.getByPlaceholderText('React, Node.js, MongoDB'), 'React, Node.js')
    await user.click(screen.getByRole('button', { name: 'Add candidate' }))

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/candidates', expect.objectContaining({
      firstName: 'Ari',
      lastName: 'Stone',
      email: 'ari@example.test',
      skills: ['React', 'Node.js'],
    })))
    expect(onSaved).toHaveBeenCalledWith(candidate)
  })

  it('renders matched and missing skills from the API result', async () => {
    renderApplicationMatch({
      score: 50,
      matchedSkills: ['react'],
      missingSkills: ['mongodb'],
      algorithm: 'required-skill-overlap-v1',
    })

    expect(await screen.findByText('50%')).toBeInTheDocument()
    expect(screen.getByText('react')).toBeInTheDocument()
    expect(screen.getByText('mongodb')).toBeInTheDocument()
    expect(screen.getByText(/required-skill-overlap-v1/)).toBeInTheDocument()
  })

  it('shows a matching score as unavailable when the API returns null', async () => {
    renderApplicationMatch({
      score: null,
      matchedSkills: [],
      missingSkills: [],
      reason: 'No required skills are defined for this job.',
      algorithm: 'required-skill-overlap-v1',
    })

    expect(await screen.findByText('Score unavailable')).toBeInTheDocument()
    expect(screen.getByText('No required skills are defined for this job.')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('submits only an allowed next application stage', async () => {
    const user = userEvent.setup()
    let currentStage = 'new'
    const responses = applicationDetail({
      score: 50,
      matchedSkills: ['react'],
      missingSkills: ['mongodb'],
      algorithm: 'required-skill-overlap-v1',
    })
    api.get.mockImplementation((url) => {
      if (url.endsWith('/match')) return Promise.resolve(responses.match)
      const current = applicationDetail(responses.match.data.data.match, currentStage)
      return Promise.resolve(current)
    })
    api.patch.mockImplementation((_url, payload) => {
      currentStage = payload.stage
      return Promise.resolve({ data: { data: { _id: 'application-1', stage: currentStage } } })
    })
    render(
      <MemoryRouter initialEntries={['/applications/application-1']}>
        <Routes>
          <Route path="/applications/:applicationId" element={<ApplicationDetailPage />} />
        </Routes>
      </MemoryRouter>,
    )

    const stageSelect = await screen.findByLabelText('Next application stage')
    expect(screen.queryByRole('option', { name: 'interview' })).not.toBeInTheDocument()
    await user.selectOptions(stageSelect, 'screening')
    await user.click(screen.getByRole('button', { name: 'Update stage' }))

    await waitFor(() => expect(api.patch).toHaveBeenCalledWith(
      '/applications/application-1/stage',
      { stage: 'screening' },
    ))
    expect(await screen.findByText('screening', { exact: true })).toBeInTheDocument()
  })

  it('uses server pagination totals for dashboard metrics and pipeline counts', async () => {
    const stageTotals = {
      new: 7,
      screening: 4,
      interview: 2,
      offer: 1,
      hired: 3,
      rejected: 8,
    }
    api.get.mockImplementation((url, options = {}) => {
      if (url === '/candidates') return Promise.resolve({ data: { pagination: { total: 27 } } })
      if (url === '/jobs') return Promise.resolve({ data: { pagination: { total: 5 } } })
      if (url === '/activities') return Promise.resolve({
        data: {
          data: [{
            _id: 'activity-1',
            summary: 'Candidate created',
            entityType: 'candidate',
            entityId: 'candidate-1',
            type: 'candidate.created',
            createdAt: '2025-01-03T00:00:00.000Z',
          }],
        },
      })
      if (url === '/applications') {
        const total = options.params?.stage ? stageTotals[options.params.stage] : 25
        return Promise.resolve({ data: { pagination: { total } } })
      }
      return Promise.reject(new Error(`Unexpected API request: ${url}`))
    })

    render(<MemoryRouter><DashboardPage /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Recruiting overview' })).toBeInTheDocument()
    expect(screen.getByText('27')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(screen.getByText('25')).toBeInTheDocument()
    expect(screen.getByText('Candidate created')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('/jobs', { params: { status: 'open', page: 1, limit: 1 } })
  })
})
