import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

let csrfToken = null
let csrfRequest = null

export function refreshCsrfToken() {
  if (!csrfRequest) {
    csrfRequest = api.get('/auth/csrf')
      .then(({ data }) => {
        csrfToken = data.data.csrfToken
        return csrfToken
      })
      .finally(() => {
        csrfRequest = null
      })
  }
  return csrfRequest
}

api.interceptors.request.use(async (config) => {
  const method = config.method?.toUpperCase()
  if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
    return config
  }

  await refreshCsrfToken()

  config.headers = config.headers || {}
  if (typeof config.headers.set === 'function') {
    config.headers.set('X-CSRF-Token', csrfToken)
  } else {
    config.headers['X-CSRF-Token'] = csrfToken
  }
  return config
})

api.interceptors.response.use(undefined, (error) => {
  const path = error.config?.url || ''
  const authenticationEndpoints = ['/auth/login', '/auth/register', '/auth/me', '/auth/csrf']
  if (
    error.response?.status === 401
    && !authenticationEndpoints.some((endpoint) => path.endsWith(endpoint))
    && typeof window !== 'undefined'
  ) {
    window.dispatchEvent(new Event('recruitflow:session-expired'))
  }
  return Promise.reject(error)
})

export function getApiError(error) {
  const response = axios.isAxiosError(error) ? error.response : null
  const apiError = response?.data?.error

  return {
    status: response?.status ?? null,
    code: apiError?.code ?? 'NETWORK_ERROR',
    message: apiError?.message ?? 'Unable to reach RecruitFlow. Check your connection and try again.',
    details: Array.isArray(apiError?.details) ? apiError.details : [],
  }
}

export default api
