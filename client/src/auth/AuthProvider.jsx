import { useCallback, useEffect, useMemo, useState } from 'react'
import api, { getApiError, refreshCsrfToken } from '../api/http.js'
import { AuthContext } from './AuthContext.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading')
  const [authError, setAuthError] = useState('')

  const fetchSession = useCallback(async () => {
    await refreshCsrfToken()
    const { data } = await api.get('/auth/me')
    return data.data
  }, [])

  const applySessionError = useCallback((error) => {
    const apiError = getApiError(error)
    setUser(null)
    if (apiError.status === 401) {
      setStatus('anonymous')
      return
    }

    setAuthError(apiError.message)
    setStatus('error')
  }, [])

  const restoreSession = useCallback(async () => {
    try {
      setUser(await fetchSession())
      setAuthError('')
      setStatus('authenticated')
    } catch (error) {
      applySessionError(error)
    }
  }, [applySessionError, fetchSession])

  const retrySession = useCallback(async () => {
    setStatus('loading')
    setAuthError('')
    await restoreSession()
  }, [restoreSession])

  useEffect(() => {
    let active = true
    fetchSession()
      .then((restoredUser) => {
        if (!active) return
        setUser(restoredUser)
        setStatus('authenticated')
      })
      .catch((error) => {
        if (active) applySessionError(error)
      })

    return () => {
      active = false
    }
  }, [applySessionError, fetchSession])

  useEffect(() => {
    function handleSessionExpired() {
      setUser(null)
      setStatus('anonymous')
      setAuthError('')
    }

    window.addEventListener('recruitflow:session-expired', handleSessionExpired)
    return () => window.removeEventListener('recruitflow:session-expired', handleSessionExpired)
  }, [])

  const signIn = useCallback(async (credentials) => {
    const { data } = await api.post('/auth/login', credentials)
    setUser(data.data)
    setStatus('authenticated')
    setAuthError('')
    return data.data
  }, [])

  const register = useCallback(async (profile) => {
    const { data } = await api.post('/auth/register', profile)
    setUser(data.data)
    setStatus('authenticated')
    setAuthError('')
    return data.data
  }, [])

  const signOut = useCallback(async () => {
    await api.post('/auth/logout')
    setUser(null)
    setStatus('anonymous')
  }, [])

  const value = useMemo(() => ({
    user,
    status,
    authError,
    signIn,
    register,
    signOut,
    restoreSession,
    retrySession,
  }), [user, status, authError, signIn, register, signOut, restoreSession, retrySession])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
