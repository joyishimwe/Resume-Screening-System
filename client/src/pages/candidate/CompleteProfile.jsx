import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { uploadResume } from '../../api'
import '../Login.css'
import './Candidate.css'

export default function CompleteProfile() {
  const navigate  = useNavigate()
  const stored    = JSON.parse(localStorage.getItem('irs_user') || '{}')
  const [file,    setFile]    = useState(null)
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')
  const [dragOver, setDragOver] = useState(false)

  const handleFile = (f) => {
    const allowed = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
    if (!allowed.includes(f.type)) { setError('Only PDF, DOC, or DOCX files are allowed.'); return }
    if (f.size > 5 * 1024 * 1024) { setError('File must be under 5MB.'); return }
    setFile(f); setError('')
  }

  const handleDrop = (e) => {
    e.preventDefault(); setDragOver(false)
    const f = e.dataTransfer.files[0]
    if (f) handleFile(f)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!file) { setError('Please select your resume file.'); return }
    setLoading(true)
    try {
      await uploadResume(file)
      // Mark profile as complete in localStorage
      localStorage.setItem('irs_user', JSON.stringify({ ...stored, has_resume: true }))
      navigate('/candidate/dashboard')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-wrapper" style={{ background: 'linear-gradient(135deg, #1e3a2a 0%, #34a853 100%)' }}>
      <div className="login-card" style={{ maxWidth: 500 }}>
        <div className="login-logo"><span>🎯</span><h1 style={{ color: '#34a853' }}>IRS</h1></div>
        <h2>Complete Your Profile</h2>
        <p className="login-sub">Welcome, {stored.name}! One last step — upload your CV so the AI can match you with the right jobs.</p>

        {error && <div className="login-error">⚠️ {error}</div>}

        <form onSubmit={handleSubmit} className="login-form">
          {/* Drop zone */}
          <div
            className={`resume-dropzone ${dragOver ? 'drag-over' : ''} ${file ? 'has-file' : ''}`}
            onDragOver={e => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => document.getElementById('resume-input').click()}
          >
            <input
              id="resume-input"
              type="file"
              accept=".pdf,.doc,.docx"
              style={{ display: 'none' }}
              onChange={e => e.target.files[0] && handleFile(e.target.files[0])}
            />
            {file ? (
              <>
                <div className="dropzone-icon">📄</div>
                <p className="dropzone-filename">{file.name}</p>
                <p className="dropzone-size">{(file.size / 1024).toFixed(0)} KB</p>
                <span className="dropzone-change">Click to change</span>
              </>
            ) : (
              <>
                <div className="dropzone-icon">📂</div>
                <p className="dropzone-text">Drag & drop your CV here</p>
                <p className="dropzone-sub">or click to browse</p>
                <p className="dropzone-hint">PDF, DOC, DOCX — max 5MB</p>
              </>
            )}
          </div>

          <div className="ai-info-box">
            🤖 After you apply for a job, the AI model will analyze this CV against the job requirements and automatically decide if you are shortlisted.
          </div>

          <button type="submit" className="btn-login" style={{ background: '#34a853' }} disabled={loading || !file}>
            {loading ? 'Uploading...' : 'Upload CV & Continue'}
          </button>

          <button type="button" className="btn-login" style={{ background: '#9aa0a6', marginTop: 8 }}
            onClick={() => navigate('/candidate/dashboard')}>
            Skip for now
          </button>
        </form>
      </div>
    </div>
  )
}
