import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { LoginShell } from '../components/LoginShell'
import { IconCheckCircle } from '../components/Icons'
import './Login.css'

export default function ResetPassword() {
  const navigate = useNavigate()
  const [params]   = useSearchParams()
  const token      = params.get('token')

  const [password,  setPassword]  = useState('')
  const [confirm,   setConfirm]   = useState('')
  const [showPw,    setShowPw]    = useState(false)
  const [showCp,    setShowCp]    = useState(false)
  const [loading,   setLoading]   = useState(false)
  const [done,      setDone]      = useState(false)
  const [error,     setError]     = useState('')

  useEffect(() => {
    if (!token) setError('Invalid or missing reset token. Please request a new link.')
  }, [token])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!password) { setError('Please enter a new password.'); return }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return }
    if (password !== confirm) { setError('Passwords do not match.'); return }

    setLoading(true); setError('')
    try {
      const res  = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message)
      setDone(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <LoginShell>
      <div className="login-card">
        {done ? (
          <div className="login-card-header">
            <span className="login-icon-circle" aria-hidden="true">
              <IconCheckCircle size={28} />
            </span>
            <h2>Password updated</h2>
            <p className="login-sub">
              Your password has been reset. You can now sign in with your new password.
            </p>
            <button type="button" className="login-btn-primary" style={{ marginTop: 24 }} onClick={() => navigate('/login')}>
              Sign in
            </button>
          </div>
        ) : (
          <>
            <div className="login-card-header">
              <h2>Set new password</h2>
              <p className="login-sub">Enter and confirm your new password below.</p>
            </div>

            {error && <div className="login-error">{error}</div>}

            {token && (
              <form onSubmit={handleSubmit} className="login-form">
                <div className="form-group">
                  <label>New password</label>
                  <div className="password-field">
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={password}
                      onChange={e => { setPassword(e.target.value); setError('') }}
                      placeholder="Min. 6 characters"
                      autoFocus
                    />
                    <button type="button" className="toggle-pw" onClick={() => setShowPw(p => !p)}>
                      {showPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
                <div className="form-group">
                  <label>Confirm password</label>
                  <div className="password-field">
                    <input
                      type={showCp ? 'text' : 'password'}
                      value={confirm}
                      onChange={e => { setConfirm(e.target.value); setError('') }}
                      placeholder="Repeat password"
                    />
                    <button type="button" className="toggle-pw" onClick={() => setShowCp(p => !p)}>
                      {showCp ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
                <button type="submit" className="login-btn-primary" disabled={loading}>
                  {loading ? 'Updating…' : 'Reset password'}
                </button>
              </form>
            )}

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
