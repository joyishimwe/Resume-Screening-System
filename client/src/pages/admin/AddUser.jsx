import { useState } from 'react'
import { addRecruiter } from '../../api'

const empty = {
  full_name: '', email: '', phone: '', password: '',
  role: 'recruiter', department: '', gender: '', address: '',
}

export default function AddUser() {
  const [form, setForm] = useState(empty)
  const [success, setSuccess] = useState(false)
  const [errors, setErrors] = useState({})

  const validate = () => {
    const e = {}
    if (!form.full_name.trim()) e.full_name = 'Full name is required'
    if (!form.email.trim()) e.email = 'Email is required'
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Invalid email'
    if (!form.password.trim()) e.password = 'Password is required'
    else if (form.password.length < 6) e.password = 'Minimum 6 characters'
    if (!form.phone.trim()) e.phone = 'Phone is required'
    return e
  }

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setErrors({ ...errors, [e.target.name]: '' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const e2 = validate()
    if (Object.keys(e2).length) { setErrors(e2); return }
    try {
      await addRecruiter({ ...form, role: 'recruiter' })
      setSuccess(true)
      setForm(empty)
      setTimeout(() => setSuccess(false), 3000)
    } catch (err) {
      setErrors({ submit: err.message })
    }
  }

  return (
    <div className="form-wrapper">
      <div className="form-card">
        <h3 className="form-title">Add New Recruiter</h3>
        <p className="form-subtitle">Create a recruiter account</p>

        {success && <div className="alert alert-success">✅ Recruiter added successfully!</div>}
        {errors.submit && <div className="alert" style={{ background: '#fce8e6', color: '#ea4335' }}>❌ {errors.submit}</div>}

        <form onSubmit={handleSubmit} className="user-form">
          <div className="form-row">
            <div className="form-group">
              <label>Full Name *</label>
              <input name="full_name" value={form.full_name} onChange={handleChange} placeholder="e.g. Ishimwe Rene" />
              {errors.full_name && <span className="field-error">{errors.full_name}</span>}
            </div>
            <div className="form-group">
              <label>Email *</label>
              <input name="email" type="email" value={form.email} onChange={handleChange} placeholder="e.g. user@gmail.com" />
              {errors.email && <span className="field-error">{errors.email}</span>}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Phone *</label>
              <input name="phone" value={form.phone} onChange={handleChange} placeholder="+250788000000" />
              {errors.phone && <span className="field-error">{errors.phone}</span>}
            </div>
            <div className="form-group">
              <label>Password *</label>
              <input name="password" type="password" value={form.password} onChange={handleChange} placeholder="Min. 6 characters" />
              {errors.password && <span className="field-error">{errors.password}</span>}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Role</label>
              <input value="Recruiter" disabled style={{ background: '#f1f3f4', color: '#5f6368' }} />
            </div>
            <div className="form-group">
              <label>Department</label>
              <input name="department" value={form.department} onChange={handleChange} placeholder="e.g. Human Resources" />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Gender</label>
              <select name="gender" value={form.gender} onChange={handleChange}>
                <option value="">Select gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label>Address</label>
              <input name="address" value={form.address} onChange={handleChange} placeholder="e.g. Kigali, Rwanda" />
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn-cancel" onClick={() => setForm(empty)}>Clear</button>
            <button type="submit" className="btn-submit">Add User</button>
          </div>
        </form>
      </div>
    </div>
  )
}
