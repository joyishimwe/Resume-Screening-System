import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { loginUser } from '../api'
import './Login.css'

const ROLE_HOME = {
  admin:     '/admin/dashboard',
  recruiter: '/recruiter/dashboard',
  candidate: '/candidate/dashboard',
}

const ROLES = [
  { value: 'candidate', label: 'Candidate', icon: '👤' },
  { value: 'recruiter', label: 'Recruiter', icon: '👔' },
  { value: 'admin',     label: 'Admin',     icon: '🛡️' },
]

export default function Login() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const defaultRole = searchParams.get('role') || 'candidate'

  const [role,     setRole]     = useState(defaultRole)
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [showPw,   setShowPw]   = useState(false)
  const [error,    setError]    = useState('')
  const [loading,  setLoading]  = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email || !password) { setError('Please enter email and password.'); return }
    setLoading(true); setError('')
    try {
      const { token, user } = await loginUser(email, password, role)
      localStorage.setItem('irs_token', token)
      localStorage.setItem('irs_user', JSON.stringify(user))
      navigate(ROLE_HOME[user.role] || '/')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-wrapper">
      <div className="login-card">

        <div className="login-logo">
          <span>🎯</span>
          <div>
            <h1>RSS</h1>
            <p style={{ fontSize: 10, color: 'var(--text-light)', margin: 0, letterSpacing: 1.5, fontWeight: 700 }}>RESUME SCREENING SYSTEM</p>
          </div>
        </div>

        <h2>Welcome back</h2>
        <p className="login-sub">Select your role and sign in to continue</p>

        {/* Role selector */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, marginBottom: 24 }}>
          {ROLES.map(r => (
            <button
              key={r.value}
              type="button"
              onClick={() => { setRole(r.value); setError('') }}
              style={{
                padding: '12px 8px',
                border: `2px solid ${role === r.value ? 'var(--primary)' : 'var(--border)'}`,
                borderRadius: 'var(--radius)',
                background: role === r.value ? 'var(--primary-light)' : 'var(--bg)',
                color: role === r.value ? 'var(--primary-dark)' : 'var(--text-muted)',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 5,
                fontFamily: 'var(--sans)',
                transition: 'var(--transition)',
                boxShadow: role === r.value ? '0 0 0 3px rgba(99,102,241,0.15)' : 'none',
              }}
            >
              <span style={{ fontSize: 22 }}>{r.icon}</span>
              {r.label}
            </button>
          ))}
        </div>

        {error && <div className="login-error" style={{ marginBottom: 16 }}>⚠️ {error}</div>}

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label>Email address</label>
            <input
              type="email"
              value={email}
              onChange={e => { setEmail(e.target.value); setError('') }}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <div className="password-field">
              <input
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={e => { setPassword(e.target.value); setError('') }}
                placeholder="Enter your password"
                autoComplete="current-password"
              />
              <button type="button" className="toggle-pw" onClick={() => setShowPw(!showPw)}>
                {showPw ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          <button type="submit" className="btn-login" disabled={loading} style={{ marginTop: 4 }}>
            {loading ? 'Signing in...' : `Sign In as ${ROLES.find(r => r.value === role)?.label}`}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: 22, fontSize: 13, color: 'var(--text-muted)', fontWeight: 500 }}>
          New candidate?{' '}
          <span
            style={{ color: 'var(--primary)', fontWeight: 700, cursor: 'pointer' }}
            onClick={() => navigate('/register')}
          >
            Create an account
          </span>
        </div>

        <p className="login-footer">INES Ruhengeri · ICT Department · 2026</p>
      </div>
    </div>
  )
}
