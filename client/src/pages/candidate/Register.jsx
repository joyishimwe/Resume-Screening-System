import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { registerCandidate } from '../../api'
import '../Login.css'
import './Candidate.css'

const EDU_OPTIONS = [
  { value: 'high_school', label: 'High School' },
  { value: 'diploma',     label: 'Diploma / Associate' },
  { value: 'bachelor',    label: "Bachelor's Degree" },
  { value: 'master',      label: "Master's Degree" },
  { value: 'phd',         label: 'PhD' },
]

const empty = { full_name:'', email:'', phone:'', password:'', confirm_password:'', gender:'', date_of_birth:'', address:'', education:'', skills:'', experience:'' }

export default function Register() {
  const navigate = useNavigate()
  const [form,    setForm]    = useState(empty)
  const [errors,  setErrors]  = useState({})
  const [step,    setStep]    = useState(1)
  const [loading, setLoading] = useState(false)
  const [done,    setDone]    = useState(false)

  const change = (e) => { setForm({...form, [e.target.name]: e.target.value}); setErrors({...errors, [e.target.name]: ''}) }

  const validateStep1 = () => {
    const e = {}
    if (!form.full_name.trim()) e.full_name = 'Required'
    if (!form.email.trim()) e.email = 'Required'
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Invalid email'
    if (!form.phone.trim()) e.phone = 'Required'
    if (!form.password) e.password = 'Required'
    else if (form.password.length < 6) e.password = 'Min. 6 characters'
    if (form.password !== form.confirm_password) e.confirm_password = 'Passwords do not match'
    return e
  }
  const validateStep2 = () => {
    const e = {}
    if (!form.education) e.education = 'Required'
    if (!form.skills.trim()) e.skills = 'Enter at least one skill'
    return e
  }

  const nextStep = () => {
    const errs = validateStep1()
    if (Object.keys(errs).length) { setErrors(errs); return }
    setErrors({}); setStep(2)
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

  if (done) return (
    <div className="login-wrapper" style={{ background: 'linear-gradient(135deg, #1e3a2a 0%, #34a853 100%)' }}>
      <div className="login-card">
        <div className="alert alert-success" style={{ marginBottom: 16 }}>✅ Account created successfully!</div>
        <button className="btn-login" style={{ background: '#34a853' }} onClick={() => navigate('/candidate/login')}>Go to Login</button>
      </div>
    </div>
  )

  return (
    <div className="login-wrapper" style={{ background: 'linear-gradient(135deg, #1e3a2a 0%, #34a853 100%)' }}>
      <div className="login-card" style={{ maxWidth: 520 }}>
        <div className="login-logo"><span>🎯</span><h1 style={{ color: '#34a853' }}>IRS</h1></div>
        <h2>Create Candidate Account</h2>
        <p className="login-sub">Step {step} of 2 — {step === 1 ? 'Personal Info' : 'Qualifications'}</p>
        <div className="step-bar" style={{ margin: '12px 0 20px' }}>
          <div className={`step-dot ${step >= 1 ? 'active' : ''}`} style={step >= 1 ? { background: '#34a853' } : {}}>1</div>
          <div className={`step-line ${step >= 2 ? 'active' : ''}`} style={step >= 2 ? { background: '#34a853' } : {}} />
          <div className={`step-dot ${step >= 2 ? 'active' : ''}`} style={step >= 2 ? { background: '#34a853' } : {}}>2</div>
        </div>
        {errors.submit && <div className="login-error">⚠️ {errors.submit}</div>}
        <form onSubmit={step === 1 ? (e) => { e.preventDefault(); nextStep() } : handleSubmit} className="login-form" style={{ textAlign: 'left' }}>
          {step === 1 && (
            <>
              <div className="form-row-2">
                <div className="form-group"><label>Full Name *</label><input name="full_name" value={form.full_name} onChange={change} placeholder="Alice Mukamana" />{errors.full_name && <span className="field-error">{errors.full_name}</span>}</div>
                <div className="form-group"><label>Email *</label><input name="email" type="email" value={form.email} onChange={change} placeholder="you@gmail.com" />{errors.email && <span className="field-error">{errors.email}</span>}</div>
              </div>
              <div className="form-row-2">
                <div className="form-group"><label>Phone *</label><input name="phone" value={form.phone} onChange={change} placeholder="+250788000000" />{errors.phone && <span className="field-error">{errors.phone}</span>}</div>
                <div className="form-group"><label>Gender</label><select name="gender" value={form.gender} onChange={change}><option value="">Select</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></div>
              </div>
              <div className="form-row-2">
                <div className="form-group"><label>Password *</label><input name="password" type="password" value={form.password} onChange={change} placeholder="Min. 6 chars" />{errors.password && <span className="field-error">{errors.password}</span>}</div>
                <div className="form-group"><label>Confirm Password *</label><input name="confirm_password" type="password" value={form.confirm_password} onChange={change} placeholder="Repeat" />{errors.confirm_password && <span className="field-error">{errors.confirm_password}</span>}</div>
              </div>
              <button type="submit" className="btn-login" style={{ background: '#34a853' }}>Next →</button>
            </>
          )}
          {step === 2 && (
            <>
              <div className="form-group">
                <label>Education Level *</label>
                <select name="education" value={form.education} onChange={change}>
                  <option value="">Select</option>
                  {EDU_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                {errors.education && <span className="field-error">{errors.education}</span>}
              </div>
              <div className="form-group">
                <label>Skills * <span style={{ fontWeight: 400, fontSize: 11, color: '#9aa0a6' }}>(comma-separated)</span></label>
                <input name="skills" value={form.skills} onChange={change} placeholder="e.g. JavaScript, React, Python" />
                {errors.skills && <span className="field-error">{errors.skills}</span>}
              </div>
              <div className="form-group">
                <label>Years of Experience</label>
                <input name="experience" type="number" min="0" value={form.experience} onChange={change} placeholder="e.g. 2" />
              </div>
              <div className="ai-info-box" style={{ marginBottom: 8 }}>
                🤖 Your skills and education will be used to match you with relevant jobs only.
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn-login" style={{ background: '#5f6368', flex: 1 }} onClick={() => setStep(1)}>← Back</button>
                <button type="submit" className="btn-login" style={{ background: '#34a853', flex: 2 }} disabled={loading}>{loading ? 'Creating...' : 'Create Account'}</button>
              </div>
            </>
          )}
        </form>
        <p className="login-footer" style={{ marginTop: 20 }}>
          Already have an account? <span style={{ color: '#34a853', cursor: 'pointer', fontWeight: 600 }} onClick={() => navigate('/candidate/login')}>Sign in</span>
        </p>
      </div>
    </div>
  )
}
