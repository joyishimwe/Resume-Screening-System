import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LoginShell } from '../components/LoginShell'
import { IconMail } from '../components/Icons'
import './Login.css'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [email,   setEmail]   = useState('')
  const [loading, setLoading] = useState(false)
  const [sent,    setSent]    = useState(false)
  const [error,   setError]   = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email.trim()) { setError('Please enter your email address.'); return }
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      const contentType = res.headers.get('content-type') || ''
      if (!contentType.includes('application/json')) {
        throw new Error('Server needs to be restarted. Please restart the server and try again.')
      }
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      setSent(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <LoginShell>
      <div className="login-card">
        {sent ? (
          <div className="login-card-header">
            <span className="login-icon-circle" aria-hidden="true">
              <IconMail size={28} />
            </span>
            <h2>Check your email</h2>
            <p className="login-sub">
              If <strong className="login-email-highlight">{email}</strong> is registered,
              you will receive a password reset link shortly. Check your inbox and spam folder.
            </p>
            <button type="button" className="login-btn-primary" style={{ marginTop: 24 }} onClick={() => navigate('/login')}>
              Back to sign in
            </button>
          </div>
        ) : (
          <>
            <div className="login-card-header">
              <h2>Forgot password</h2>
              <p className="login-sub">Enter your email and we will send you a reset link.</p>
            </div>
            {error && <div className="login-error">{error}</div>}
            <form onSubmit={handleSubmit} className="login-form">
              <div className="form-group">
                <label>Email address</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => { setEmail(e.target.value); setError('') }}
                  placeholder="you@example.com"
                  autoFocus
                />
              </div>
              <button type="submit" className="login-btn-primary" disabled={loading}>
                {loading ? 'Sending…' : 'Send reset link'}
              </button>
            </form>
            <div className="login-footer-actions">
              <button type="button" className="login-link login-link-muted" onClick={() => navigate('/login')}>
                Back to sign in
              </button>
            </div>
          </>
        )}
      </div>
    </LoginShell>
  )
}
