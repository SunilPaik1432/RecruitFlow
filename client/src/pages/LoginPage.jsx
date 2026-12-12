import { useState } from 'react'
import { ArrowRight, LockKeyhole, Mail } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { getApiError } from '../api/http.js'
import { useAuth } from '../auth/useAuth.js'
import AuthLayout from './AuthLayout.jsx'

export default function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setSubmitting(true)
    try {
      await signIn({ email: email.trim(), password })
      toast.success('Welcome back.')
      navigate(location.state?.from?.pathname || '/', { replace: true })
    } catch (error) {
      const apiError = getApiError(error)
      setErrorMessage(apiError.message)
      if (apiError.status === 429) toast.error('Too many attempts. Please wait and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to pick up where your team left off."
      footer={<>New to RecruitFlow? <Link to="/register">Create an account</Link></>}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        {errorMessage && <div className="form-alert" role="alert">{errorMessage}</div>}
        <label className="field-label" htmlFor="login-email">Work email</label>
        <div className="input-with-icon">
          <Mail size={18} aria-hidden="true" />
          <input
            autoComplete="email"
            id="login-email"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
            required
            maxLength={254}
          />
        </div>
        <div className="field-heading">
          <label className="field-label" htmlFor="login-password">Password</label>
        </div>
        <div className="input-with-icon">
          <LockKeyhole size={18} aria-hidden="true" />
          <input
            autoComplete="current-password"
            id="login-password"
            name="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            required
            minLength={12}
            maxLength={128}
          />
        </div>
        <button className="button button-primary auth-submit" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
          {!submitting && <ArrowRight size={17} aria-hidden="true" />}
        </button>
      </form>
    </AuthLayout>
  )
}
