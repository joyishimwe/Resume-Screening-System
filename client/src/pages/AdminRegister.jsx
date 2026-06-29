import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AuthBrand } from '../components/Logo'
import './Login.css'

const empty = { full_name: '', email: '', phone: '', password: '', confirm_password: '' }

function validateEmail(email) {
  const t = email.trim()
  if (t.length < 6) return false
  if (/\.\./.test(t) || /\.@/.test(t) || /@\./.test(t)) return false
  return /^[a-zA-Z0-9][a-zA-Z0-9._%+\-]*[a-zA-Z0-9]@[a-zA-Z0-9][a-zA-Z0-9.\-]*\.[a-zA-Z]{2,}$/.test(t)
}

function validatePhone(phone) {
  const trimmed = phone.trim()
  const digits  = trimmed.replace(/\D/g, '')
  if (/^0\d{9}$/.test(digits)) return true
  const intlClean = trimmed.replace(/[\s\-()]/g, '')
  if (/^\+\d+$/.test(intlClean)) {
    const d = intlClean.slice(1)
    return d.length >= 10 && d.length <= 12
  }
  return false
}

export default function AdminRegister() {
  const navigate = useNavigate()
  const [form,    setForm]    = useState(empty)
  const [errors,  setErrors]  = useState({})
  const [loading, setLoading] = useState(false)
  const [done,    setDone]    = useState(false)
  const [showPw,  setShowPw]  = useState(false)
  const [showCp,  setShowCp]  = useState(false)

  const change = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setErrors({ ...errors, [e.target.name]: '' })
  }

  const validate = () => {
    const e = {}
    if (!form.full_name.trim()) e.full_name = 'Full name is required'
    else if (!/^[a-zA-ZÀ-ÿ'\- ]{3,80}$/.test(form.full_name.trim())) e.full_name = 'Name must be letters only (3–80 chars)'

    if (!form.email.trim()) e.email = 'Email is required'
    else if (!validateEmail(form.email)) e.email = 'Enter a valid email address'

    if (!form.phone.trim()) e.phone = 'Phone is required'
    else if (!validatePhone(form.phone)) e.phone = 'Enter a valid phone number (10 digits or +country code)'

    if (!form.password) e.password = 'Password is required'
    else if (form.password.length < 6) e.password = 'Minimum 6 characters'
    else if (!/[a-zA-Z]/.test(form.password)) e.password = 'Must contain at least one letter'

    if (!form.confirm_password) e.confirm_password = 'Please confirm your password'
    else if (form.password !== form.confirm_password) e.confirm_password = 'Passwords do not match'

    return e
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/register-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: form.full_name.trim(),
          email:     form.email.trim().toLowerCase(),
          phone:     form.phone.trim(),
          password:  form.password,
        }),
      })

      // Check if response is JSON (server may return HTML if route not found)
      const contentType = res.headers.get('content-type') || ''
      if (!contentType.includes('application/json')) {
        throw new Error('Server error: please restart the server and try again.')
      }

      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Registration failed')
      setDone(true)
    } catch (err) {
      setErrors({ submit: err.message })
    } finally {
      setLoading(false)
    }
  }

  if (done) return (
    <div className="login-wrapper" style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)' }}>
      <div className="login-card" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 56, marginBottom: 12 }}>🎉</div>
        <h2 style={{ color: '#6366f1', marginBottom: 8 }}>Admin Account Created!</h2>
        <p style={{ color: '#555', fontSize: 14, marginBottom: 24 }}>
          Your admin account has been created. You can now sign in.
        </p>
        <button className="btn-login" style={{ background: '#6366f1' }} onClick={() => navigate('/login')}>
          Go to Login →
        </button>
      </div>
    </div>
  )

  return (
    <div className="login-wrapper" style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)' }}>
      <div className="login-card" style={{ maxWidth: 480 }}>

        {/* Logo */}
        <AuthBrand />

        <h2>Create Admin Account</h2>
        <p className="login-sub">Register as a system administrator.</p>

        {errors.submit && <div className="login-error" style={{ marginBottom: 16 }}>{errors.submit}</div>}

        <form onSubmit={handleSubmit} className="login-form" style={{ textAlign: 'left' }} noValidate>

          {/* Full Name */}
          <div className="form-group">
            <label>Full Name <span style={{ color: '#e53e3e' }}>*</span></label>
            <input name="full_name" value={form.full_name} onChange={change}
              placeholder="e.g. John Doe"
              style={{ borderColor: errors.full_name ? '#e53e3e' : '' }} />
            {errors.full_name && <span className="field-error">{errors.full_name}</span>}
          </div>

          {/* Email */}
          <div className="form-group">
            <label>Email <span style={{ color: '#e53e3e' }}>*</span></label>
            <input name="email" type="email" value={form.email} onChange={change}
              placeholder="admin@example.com"
              style={{ borderColor: errors.email ? '#e53e3e' : '' }} />
            {errors.email && <span className="field-error">{errors.email}</span>}
          </div>

          {/* Phone */}
          <div className="form-group">
            <label>Phone <span style={{ color: '#e53e3e' }}>*</span></label>
            <input name="phone" value={form.phone} onChange={change}
              placeholder="0789467644 or +250789467644"
              style={{ borderColor: errors.phone ? '#e53e3e' : '' }} />
            {errors.phone && <span className="field-error">{errors.phone}</span>}
          </div>

          {/* Password */}
          <div className="form-row-2">
            <div className="form-group">
              <label>Password <span style={{ color: '#e53e3e' }}>*</span></label>
              <div style={{ position: 'relative' }}>
                <input name="password" type={showPw ? 'text' : 'password'}
                  value={form.password} onChange={change}
                  placeholder="Min. 6 characters"
                  style={{ borderColor: errors.password ? '#e53e3e' : '', paddingRight: 40 }} />
                <button type="button" onClick={() => setShowPw(p => !p)}
                  style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, color: '#9aa0a6' }}>
                  {showPw ? 'Hide' : 'Show'}
                </button>
              </div>
              {errors.password && <span className="field-error">{errors.password}</span>}
            </div>

            <div className="form-group">
              <label>Confirm Password <span style={{ color: '#e53e3e' }}>*</span></label>
              <div style={{ position: 'relative' }}>
                <input name="confirm_password" type={showCp ? 'text' : 'password'}
                  value={form.confirm_password} onChange={change}
                  placeholder="Repeat password"
                  style={{ borderColor: errors.confirm_password ? '#e53e3e' : '', paddingRight: 40 }} />
                <button type="button" onClick={() => setShowCp(p => !p)}
                  style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, color: '#9aa0a6' }}>
                  {showCp ? 'Hide' : 'Show'}
                </button>
              </div>
              {errors.confirm_password && <span className="field-error">{errors.confirm_password}</span>}
            </div>
          </div>

          <button type="submit" className="btn-login"
            style={{ background: '#6366f1', marginTop: 4 }}
            disabled={loading}>
            {loading ? 'Creating account...' : 'Create Admin Account'}
          </button>
        </form>

        <p className="login-footer" style={{ marginTop: 20 }}>
          Already have an account?{' '}
          <span style={{ color: '#6366f1', cursor: 'pointer', fontWeight: 600 }}
            onClick={() => navigate('/login')}>
            Sign in
          </span>
        </p>
      </div>
    </div>
  )
}
