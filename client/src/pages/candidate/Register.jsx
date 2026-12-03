import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { registerCandidate } from '../../api'
import { AuthBrand } from '../../components/Logo'
import '../Login.css'
import './Candidate.css'

const FIELD_OPTIONS = [
  { value: '', label: 'Select field of study' },
  { value: 'computer_science',       label: 'Computer Science' },
  { value: 'information_technology', label: 'Information Technology' },
  { value: 'software_engineering',   label: 'Software Engineering' },
  { value: 'data_science',           label: 'Data Science & AI' },
  { value: 'electrical_engineering', label: 'Electrical Engineering' },
  { value: 'computer_engineering',   label: 'Computer Engineering' },
  { value: 'business_administration',label: 'Business Administration' },
  { value: 'accounting_finance',     label: 'Accounting & Finance' },
  { value: 'economics',              label: 'Economics' },
  { value: 'statistics_mathematics', label: 'Statistics & Mathematics' },
  { value: 'networking_security',    label: 'Networking & Cybersecurity' },
  { value: 'graphic_design',         label: 'Graphic Design & Multimedia' },
  { value: 'education',              label: 'Education' },
  { value: 'medicine_health',        label: 'Medicine & Health Sciences' },
  { value: 'law',                    label: 'Law' },
  { value: 'agriculture',            label: 'Agriculture' },
  { value: 'civil_engineering',      label: 'Civil Engineering' },
  { value: 'mechanical_engineering', label: 'Mechanical Engineering' },
  { value: 'other',                  label: 'Other' },
]

const empty = {
  full_name: '', email: '', phone: '', password: '', confirm_password: '',
  gender: '', education: '', field_of_study: '',
}

// ── Validators ────────────────────────────────────────────────────────────────

function validateEmail(email) {
  // Local part must start AND end with letter/number, no consecutive dots, no dot before @
  const re = /^[a-zA-Z0-9][a-zA-Z0-9._%+\-]*[a-zA-Z0-9]@[a-zA-Z0-9][a-zA-Z0-9.\-]*\.[a-zA-Z]{2,}$/
  const trimmed = email.trim()
  // Also reject if local part is a single char that's not letter/number
  if (trimmed.length < 6) return false
  // No consecutive dots
  if (/\.\./.test(trimmed)) return false
  // No dot immediately before @
  if (/\.@/.test(trimmed)) return false
  // No dot immediately after @
  if (/@\./.test(trimmed)) return false
  return re.test(trimmed)
}

function validatePhone(phone) {
  const trimmed = phone.trim()
  // Local format: exactly 10 digits starting with 0 (e.g. 0789467644)
  if (/^0\d{9}$/.test(trimmed)) return true
  // International format: + then exactly 1-3 digit country code + exactly 9 subscriber digits
  // Total characters: 1(+) + 1-3(country) + 9(subscriber) = 11-13 chars max
  // We explicitly check total length to prevent e.g. +2507894676444 (14 chars)
  if (trimmed.startsWith('+')) {
    const digits = trimmed.slice(1) // remove the +
    // digits must be 10-12 total (1-3 country code + 9 subscriber)
    if (digits.length < 10 || digits.length > 12) return false
    if (!/^\d+$/.test(digits)) return false
    return true
  }
  return false
}

function validateName(name) {
  // At least 2 words, only letters, spaces, hyphens, apostrophes
  return /^[a-zA-ZÀ-ÿ'-]{2,}(\s[a-zA-ZÀ-ÿ'-]{1,})+$/.test(name.trim())
}

export default function Register() {
  const navigate = useNavigate()
  const [form,    setForm]    = useState(empty)
  const [errors,  setErrors]  = useState({})
  const [step,    setStep]    = useState(1)
  const [loading, setLoading] = useState(false)
  const [done,    setDone]    = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const change = (e) => {
    let { name, value } = e.target
    // Hard-limit phone to 13 chars (+250 = 4 chars + 9 digits = 13)
    if (name === 'phone' && value.length > 13) return
    setForm({ ...form, [name]: value })
    setErrors({ ...errors, [name]: '' })
  }

  // ── Step 1 validation ──────────────────────────────────────────────────────
  const validateStep1 = () => {
    const e = {}

    // Full name
    if (!form.full_name.trim()) {
      e.full_name = 'Full name is required'
    } else if (!validateName(form.full_name)) {
      e.full_name = 'Enter your first and last name (letters only)'
    } else if (form.full_name.trim().length < 3) {
      e.full_name = 'Name must be at least 3 characters'
    }

    // Email
    if (!form.email.trim()) {
      e.email = 'Email is required'
    } else if (!validateEmail(form.email)) {
      e.email = 'Enter a valid email (e.g. name@gmail.com)'
    }

    // Phone
    if (!form.phone.trim()) {
      e.phone = 'Phone number is required'
    } else if (!validatePhone(form.phone)) {
      e.phone = 'Enter a valid phone: 0789467644 or +250789467644'
    }

    // Gender
    if (!form.gender) {
      e.gender = 'Please select your gender'
    }

    // Password
    if (!form.password) {
      e.password = 'Password is required'
    } else if (form.password.length < 8) {
      e.password = 'Minimum 8 characters'
    } else if (!/[A-Z]/.test(form.password)) {
      e.password = 'Must contain at least one uppercase letter'
    } else if (!/[a-z]/.test(form.password)) {
      e.password = 'Must contain at least one lowercase letter'
    } else if (!/[0-9]/.test(form.password)) {
      e.password = 'Must contain at least one number'
    } else if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(form.password)) {
      e.password = 'Must contain at least one special character (!@#$%...)'
    }

    // Confirm password
    if (!form.confirm_password) {
      e.confirm_password = 'Please confirm your password'
    } else if (form.password !== form.confirm_password) {
      e.confirm_password = 'Passwords do not match'
    }

    return e
  }

  // ── Step 2 validation ──────────────────────────────────────────────────────
  const validateStep2 = () => {
    const e = {}
    if (!form.education) e.education = 'Please select your education level'
    if (!form.field_of_study) e.field_of_study = 'Please select your field of study'
    return e
  }

  const nextStep = () => {
    const errs = validateStep1()
    if (Object.keys(errs).length) { setErrors(errs); return }
    setErrors({})
    setStep(2)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validateStep2()
    if (Object.keys(errs).length) { setErrors(errs); return }
    setLoading(true)
    try {
      await registerCandidate(form)
      setDone(true)
    } catch (err) {
      setErrors({ submit: err.message })
    } finally {
      setLoading(false)
    }
  }

  // ── Success screen ─────────────────────────────────────────────────────────
  if (done) return (
    <div className="login-wrapper" style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)' }}>
      <div className="login-card" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 56, marginBottom: 12 }}>🎉</div>
        <h2 style={{ color: 'var(--primary)', marginBottom: 8 }}>Account Created!</h2>
        <p style={{ color: '#555', fontSize: 14, marginBottom: 24 }}>
          Your candidate account has been created successfully. You can now log in.
        </p>
        <button className="btn-login" style={{ background: 'var(--primary)' }}
          onClick={() => navigate('/candidate/login')}>
          Go to Login →
        </button>
      </div>
    </div>
  )

  return (
    <div className="login-wrapper" style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)' }}>
      <div className="login-card" style={{ maxWidth: 540 }}>

        {/* Logo */}
        <AuthBrand />

        <h2>Create Candidate Account</h2>
        <p className="login-sub">Step {step} of 2 — {step === 1 ? 'Personal Information' : 'Qualifications'}</p>

        {/* Step indicator */}
        <div style={{ display: 'flex', alignItems: 'center', margin: '16px 0 24px', padding: '0 8px' }}>
          {/* Step 1 */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <div style={{
              width: 40, height: 40, borderRadius: '50%',
              background: 'var(--primary)', color: '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 16, fontWeight: 800,
              boxShadow: step === 1 ? '0 0 0 5px rgba(79,70,229,0.20)' : 'none',
              transition: 'box-shadow 0.2s',
            }}>1</div>
            <span style={{ fontSize: 12, fontWeight: 500, color: '#9aa0a6', whiteSpace: 'nowrap' }}>
              Personal Info
            </span>
          </div>

          {/* Connector line */}
          <div style={{
            flex: 1, height: 2, margin: '0 8px', marginBottom: 22,
            background: step >= 2 ? 'var(--primary)' : '#e2e8f0',
            transition: 'background 0.3s',
          }} />

          {/* Step 2 */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <div style={{
              width: 40, height: 40, borderRadius: '50%',
              background: step >= 2 ? 'var(--primary)' : '#e2e8f0',
              color: step >= 2 ? '#fff' : '#64748b',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 16, fontWeight: 800,
              boxShadow: step === 2 ? '0 0 0 5px rgba(79,70,229,0.20)' : 'none',
              transition: 'all 0.3s',
            }}>2</div>
            <span style={{ fontSize: 12, fontWeight: 500, color: '#9aa0a6', whiteSpace: 'nowrap' }}>
              Qualifications
            </span>
          </div>
        </div>

        {errors.submit && <div className="login-error">{errors.submit}</div>}

        <form
          onSubmit={step === 1 ? (e) => { e.preventDefault(); nextStep() } : handleSubmit}
          className="login-form"
          style={{ textAlign: 'left' }}
          noValidate
        >
          {/* ── STEP 1 ── */}
          {step === 1 && (
            <>
              <div className="form-row-2">
                {/* Full Name */}
                <div className="form-group">
                  <label>Full Name <span style={{ color: '#e53e3e' }}>*</span></label>
                  <input
                    name="full_name" value={form.full_name} onChange={change}
                    placeholder="e.g. Alice Mukamana"
                    style={{ borderColor: errors.full_name ? '#e53e3e' : '' }}
                  />
                  {errors.full_name && <span className="field-error">{errors.full_name}</span>}
                </div>

                {/* Email */}
                <div className="form-group">
                  <label>Email <span style={{ color: '#e53e3e' }}>*</span></label>
                  <input
                    name="email" type="email" value={form.email} onChange={change}
                    placeholder="you@gmail.com"
                    style={{ borderColor: errors.email ? '#e53e3e' : '' }}
                  />
                  {errors.email && <span className="field-error">{errors.email}</span>}
                </div>
              </div>

              <div className="form-row-2">
                {/* Phone */}
                <div className="form-group">
                  <label>Phone <span style={{ color: '#e53e3e' }}>*</span></label>
                  <input
                    name="phone" value={form.phone} onChange={change}
                    placeholder="0789467644 or +250789467644"
                    maxLength={13}
                    style={{ borderColor: errors.phone ? '#e53e3e' : '' }}
                  />
                  {errors.phone && <span className="field-error">{errors.phone}</span>}
                </div>

                {/* Gender */}
                <div className="form-group">
                  <label>Gender <span style={{ color: '#e53e3e' }}>*</span></label>
                  <select
                    name="gender" value={form.gender} onChange={change}
                    style={{ borderColor: errors.gender ? '#e53e3e' : '' }}
                  >
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                  {errors.gender && <span className="field-error">{errors.gender}</span>}
                </div>
              </div>

              <div className="form-row-2">
                {/* Password */}
                <div className="form-group">
                  <label>Password <span style={{ color: '#e53e3e' }}>*</span></label>
                  <div style={{ position: 'relative' }}>
                    <input
                      name="password" type={showPass ? 'text' : 'password'}
                      value={form.password} onChange={change}
                      placeholder="Min. 6 characters"
                      style={{ borderColor: errors.password ? '#e53e3e' : '', paddingRight: 40 }}
                    />
                    <button type="button" onClick={() => setShowPass(p => !p)}
                      style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, color: '#9aa0a6' }}>
                      {showPass ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  {errors.password && <span className="field-error">{errors.password}</span>}
                </div>

                {/* Confirm Password */}
                <div className="form-group">
                  <label>Confirm Password <span style={{ color: '#e53e3e' }}>*</span></label>
                  <div style={{ position: 'relative' }}>
                    <input
                      name="confirm_password" type={showConfirm ? 'text' : 'password'}
                      value={form.confirm_password} onChange={change}
                      placeholder="Repeat password"
                      style={{ borderColor: errors.confirm_password ? '#e53e3e' : '', paddingRight: 40 }}
                    />
                    <button type="button" onClick={() => setShowConfirm(p => !p)}
                      style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, color: '#9aa0a6' }}>
                      {showConfirm ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  {errors.confirm_password && <span className="field-error">{errors.confirm_password}</span>}
                </div>
              </div>

              <button type="submit" className="btn-login" style={{ background: 'var(--primary)', marginTop: 4 }}>
                Next →
              </button>
            </>
          )}

          {/* ── STEP 2 ── */}
          {step === 2 && (
            <>
              {/* Education Level */}
              <div className="form-group">
                <label>Education Level <span style={{ color: '#e53e3e' }}>*</span></label>
                <select
                  name="education" value={form.education} onChange={change}
                  style={{ borderColor: errors.education ? '#e53e3e' : '' }}
                >
                  <option value="">Select education level</option>
                  <option value="high_school">High School</option>
                  <option value="a2">A2 (Advanced Secondary)</option>
                  <option value="diploma">Diploma / Associate</option>
                  <option value="bachelor">Bachelor's Degree</option>
                  <option value="master">Master's Degree</option>
                  <option value="phd">PhD</option>
                </select>
                {errors.education && <span className="field-error">{errors.education}</span>}
              </div>

              {/* Field of Study */}
              <div className="form-group">
                <label>Field of Study <span style={{ color: '#e53e3e' }}>*</span></label>
                <select
                  name="field_of_study" value={form.field_of_study} onChange={change}
                  style={{ borderColor: errors.field_of_study ? '#e53e3e' : '' }}
                >
                  {FIELD_OPTIONS.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                {errors.field_of_study && <span className="field-error">{errors.field_of_study}</span>}
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn-login"
                  style={{ background: '#5f6368', flex: 1 }}
                  onClick={() => { setStep(1); setErrors({}) }}>
                  ← Back
                </button>
                <button type="submit" className="btn-login"
                  style={{ background: 'var(--primary)', flex: 2 }}
                  disabled={loading}>
                  {loading ? 'Creating account...' : 'Create Account ✓'}
                </button>
              </div>
            </>
          )}
        </form>

        <p className="login-footer" style={{ marginTop: 20 }}>
          Already have an account?{' '}
          <span style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }}
            onClick={() => navigate('/candidate/login')}>
            Sign in
          </span>
        </p>
      </div>
    </div>
  )
}
