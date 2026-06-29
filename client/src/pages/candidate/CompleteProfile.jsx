import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { uploadResume } from '../../api'
import { LoginShell } from '../../components/LoginShell'
import { IconUpload } from '../../components/Icons'
import '../Login.css'

export default function CompleteProfile() {
  const navigate = useNavigate()
  const stored = JSON.parse(localStorage.getItem('irs_user') || '{}')
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [dragOver, setDragOver] = useState(false)

  const handleFile = (f) => {
    const allowed = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]
    if (!allowed.includes(f.type)) {
      setError('Only PDF, DOC, or DOCX files are allowed.')
      return
    }
    if (f.size > 5 * 1024 * 1024) {
      setError('File must be under 5MB.')
      return
    }
    setFile(f)
    setError('')
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    const f = e.dataTransfer.files[0]
    if (f) handleFile(f)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!file) {
      setError('Please select your resume file.')
      return
    }
    setLoading(true)
    try {
      await uploadResume(file)
      localStorage.setItem('irs_user', JSON.stringify({ ...stored, has_resume: true }))
      navigate('/candidate/dashboard')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <LoginShell>
      <div className="login-card" style={{ maxWidth: 500 }}>
        <div className="login-card-header">
          <h2>Complete your profile</h2>
          <p className="login-sub">
            Welcome, {stored.full_name || stored.name}! Upload your CV so we can match you with open roles.
          </p>
        </div>

        {error && <div className="login-error">{error}</div>}

        <form onSubmit={handleSubmit} className="login-form">
          <div
            className={`resume-dropzone ${dragOver ? 'drag-over' : ''} ${file ? 'has-file' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => document.getElementById('resume-input').click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && document.getElementById('resume-input').click()}
          >
            <input
              id="resume-input"
              type="file"
              accept=".pdf,.doc,.docx"
              style={{ display: 'none' }}
              onChange={(e) => e.target.files[0] && handleFile(e.target.files[0])}
            />
            {file ? (
              <>
                <IconUpload size={32} style={{ marginBottom: 8, color: 'var(--cp-success, #0d7a5f)' }} />
                <p className="dropzone-filename">{file.name}</p>
                <p className="dropzone-size">{(file.size / 1024).toFixed(0)} KB</p>
                <span className="dropzone-change">Click to change</span>
              </>
            ) : (
              <>
                <IconUpload size={32} style={{ marginBottom: 8, color: '#8a8a8a' }} />
                <p className="dropzone-text">Drag and drop your CV here</p>
                <p className="dropzone-sub">or click to browse</p>
                <p className="dropzone-hint">PDF, DOC, DOCX — max 5MB</p>
              </>
            )}
          </div>

          <p style={{ fontSize: 13, color: 'var(--lever-text-muted)', lineHeight: 1.5, marginBottom: 8 }}>
            After you apply, your CV is reviewed against job requirements when the posting closes.
          </p>

          <button type="submit" className="login-btn-primary" disabled={loading || !file}>
            {loading ? 'Uploading…' : 'Upload CV and continue'}
          </button>

          <button
            type="button"
            className="login-link login-link-muted"
            style={{ marginTop: 12, width: '100%' }}
            onClick={() => navigate('/candidate/dashboard')}
          >
            Skip for now
          </button>
        </form>
      </div>
    </LoginShell>
  )
}
