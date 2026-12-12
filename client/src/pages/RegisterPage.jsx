import { useState } from 'react'
import { ArrowRight, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { getApiError } from '../api/http.js'
import { useAuth } from '../auth/useAuth.js'
import AuthLayout from './AuthLayout.jsx'

function passwordError(password) {
  const byteLength = new TextEncoder().encode(password).length
  if (password.length < 12) return 'Use at least 12 characters for your password.'
  if (byteLength > 72) return 'Password must be no more than 72 bytes.'
  return ''
}

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    const validationError = passwordError(password)
    if (validationError) {
      setErrorMessage(validationError)
      return
    }

    setSubmitting(true)
    try {
      await register({ name: name.trim(), email: email.trim(), password })
      toast.success('Your workspace is ready.')
      navigate('/', { replace: true })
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
      title="Create your account"
      subtitle="Set up your recruiting workspace in a few steps."
      footer={<>Already have an account? <Link to="/login">Sign in</Link></>}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        {errorMessage && <div className="form-alert" role="alert">{errorMessage}</div>}
        <label className="field-label" htmlFor="register-name">Full name</label>
        <div className="input-with-icon">
          <UserRound size={18} aria-hidden="true" />
          <input
            autoComplete="name"
            id="register-name"
            name="name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
            required
            minLength={2}
            maxLength={80}
          />
        </div>
        <label className="field-label" htmlFor="register-email">Work email</label>
        <div className="input-with-icon">
          <Mail size={18} aria-hidden="true" />
          <input
            autoComplete="email"
            id="register-email"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
            required
            maxLength={254}
          />
        </div>
        <label className="field-label" htmlFor="register-password">Password</label>
        <div className="input-with-icon">
          <LockKeyhole size={18} aria-hidden="true" />
          <input
            autoComplete="new-password"
            id="register-password"
            name="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="At least 12 characters"
            required
            minLength={12}
            maxLength={128}
            aria-describedby="password-hint"
          />
        </div>
        <span className="field-hint" id="password-hint">Use at least 12 characters. Passwords are never stored in your browser.</span>
        <button className="button button-primary auth-submit" type="submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
          {!submitting && <ArrowRight size={17} aria-hidden="true" />}
        </button>
      </form>
    </AuthLayout>
  )
}
