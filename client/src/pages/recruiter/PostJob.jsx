import { useState } from 'react'
import { postJob } from '../../api'

const empty = {
  title: '', description: '', required_skills: '',
  required_experience: '', required_education: '',
  location: '', job_type: 'full_time', deadline: '',
}

export default function PostJob() {
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState({})
  const [success, setSuccess] = useState(false)

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setErrors({ ...errors, [e.target.name]: '' })
  }

  const validate = () => {
    const e = {}
    if (!form.title.trim())             e.title = 'Job title is required'
    if (!form.description.trim())       e.description = 'Description is required'
    if (!form.required_skills.trim())   e.required_skills = 'Required skills are needed'
    if (!form.deadline)                 e.deadline = 'Deadline is required'
    else {
      const today = new Date(); today.setHours(0,0,0,0)
      if (new Date(form.deadline) <= today) e.deadline = 'Deadline must be a future date'
    }
    return e
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }
    try {
      await postJob(form)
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
        <h3 className="form-title">Post a New Job</h3>
        <p className="form-subtitle">
          Once the deadline passes, the AI model will automatically screen and shortlist applicants.
        </p>

        {success && <div className="alert alert-success">✅ Job posted successfully!</div>}
        {errors.submit && <div className="alert" style={{ background: '#fce8e6', color: '#ea4335' }}>❌ {errors.submit}</div>}

        <form onSubmit={handleSubmit} className="user-form">
          <div className="form-group">
            <label>Job Title *</label>
            <input name="title" value={form.title} onChange={handleChange} placeholder="e.g. Software Engineer" />
            {errors.title && <span className="field-error">{errors.title}</span>}
          </div>

          <div className="form-group">
            <label>Job Description *</label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="Describe the role, responsibilities, and expectations..."
              rows={4}
            />
            {errors.description && <span className="field-error">{errors.description}</span>}
          </div>

          <div className="form-group">
            <label>Required Skills * <span className="hint">(comma-separated)</span></label>
            <input
              name="required_skills"
              value={form.required_skills}
              onChange={handleChange}
              placeholder="e.g. JavaScript, React, Node.js, MySQL"
            />
            {errors.required_skills && <span className="field-error">{errors.required_skills}</span>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Required Experience (years)</label>
              <input
                name="required_experience"
                type="number"
                min="0"
                value={form.required_experience}
                onChange={handleChange}
                placeholder="e.g. 2"
              />
            </div>
            <div className="form-group">
              <label>Required Education</label>
              <input
                name="required_education"
                value={form.required_education}
                onChange={handleChange}
                placeholder="e.g. Bachelor in Computer Science"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Location</label>
              <input name="location" value={form.location} onChange={handleChange} placeholder="e.g. Kigali, Rwanda" />
            </div>
            <div className="form-group">
              <label>Job Type</label>
              <select name="job_type" value={form.job_type} onChange={handleChange}>
                <option value="full_time">Full Time</option>
                <option value="part_time">Part Time</option>
                <option value="contract">Contract</option>
                <option value="internship">Internship</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Application Deadline *</label>
            <input name="deadline" type="date" value={form.deadline} onChange={handleChange} />
            {errors.deadline && <span className="field-error">{errors.deadline}</span>}
          </div>

          <div className="ai-notice">
            🤖 After the deadline, the AI model will automatically analyze all submitted resumes
            and mark each applicant as <strong>Shortlisted</strong> or <strong>Not Shortlisted</strong>.
            No manual action is required from you.
          </div>

          <div className="form-actions">
            <button type="button" className="btn-cancel" onClick={() => setForm(empty)}>Clear</button>
            <button type="submit" className="btn-submit">Post Job</button>
          </div>
        </form>
      </div>
    </div>
  )
}
