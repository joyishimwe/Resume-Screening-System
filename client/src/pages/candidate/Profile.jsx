import { useState, useEffect, useRef } from 'react'
import { uploadResume, getResumeStatus, getCVAnalysis, getAllJobsForCandidate } from '../../api'
import { IconUpload, IconFileText, IconCheckCircle, IconClose } from '../../components/Icons'

const EDU_LABEL = {
  high_school: 'High School', diploma: 'Diploma / Associate',
  bachelor: "Bachelor's Degree", master: "Master's Degree", phd: 'PhD',
}

const matchClass = (score) => {
  if (score >= 70) return 'cp-job-match--high'
  if (score >= 40) return 'cp-job-match--mid'
  return 'cp-job-match--low'
}

function BestMatchJobs({ skills }) {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getAllJobsForCandidate()
      .then(data => setJobs(data.slice(0, 5)))
      .catch(() => setJobs([]))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return <p style={{ fontSize: 13, color: 'var(--cp-text-muted)', padding: '8px 0' }}>Loading matching jobs...</p>
  }

  if (!jobs.length) {
    return (
      <div className="cp-profile-match-row" style={{ display: 'block' }}>
        No open jobs available at the moment.
      </div>
    )
  }

  return (
    <div>
      <div className="cp-profile-section-title">Best matching jobs ({jobs.length})</div>
      <div className="cp-profile-match-list">
        {jobs.map(job => {
          const score = job.matchScore ?? 0
          return (
            <div key={job.id} className="cp-profile-match-row">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--cp-text)', marginBottom: 2 }}>{job.title}</div>
                <div style={{ fontSize: 11, color: 'var(--cp-text-muted)' }}>
                  {job.location && `${job.location} · `}
                  Skills {job.skillScore ?? 0}% · Edu {job.educationScore ?? 0}% · Exp {job.experienceScore ?? 0}%
                  {(job.fieldOfStudyScore ?? 0) > 0 && ` · Field ${job.fieldOfStudyScore}%`}
                </div>
              </div>
              <div style={{ textAlign: 'center', flexShrink: 0 }}>
                <div className={`cp-job-match ${matchClass(score)}`} style={{ fontSize: 16, fontWeight: 900 }}>{score}%</div>
                <div style={{ fontSize: 9, color: 'var(--cp-text-light)', textTransform: 'uppercase', letterSpacing: 0.5 }}>match</div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function CandidateProfile() {
  const stored = JSON.parse(localStorage.getItem('irs_user') || '{}')
  const fileInputRef = useRef(null)

  const [status, setStatus] = useState(null)
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [uploadErr, setUploadErr] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [analysisLoading, setAnalysisLoading] = useState(false)

  useEffect(() => {
    getResumeStatus().then(setStatus).catch(console.error)
    setAnalysisLoading(true)
    getCVAnalysis()
      .then(setAnalysis)
      .catch(() => setAnalysis(null))
      .finally(() => setAnalysisLoading(false))
  }, [])

  const handleFile = (f) => {
    const allowed = ['application/pdf', 'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
    if (!allowed.includes(f.type)) { setUploadErr('Only PDF, DOC, or DOCX files are allowed.'); return }
    if (f.size > 5 * 1024 * 1024) { setUploadErr('File must be under 5MB.'); return }
    setFile(f)
    setUploadErr('')
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!file) { setUploadErr('Please select a file.'); return }
    setUploading(true)
    setUploadErr('')
    setAnalysis(null)
    setAnalysisLoading(true)
    try {
      const res = await uploadResume(file)
      setStatus({ has_resume: true, resume_path: res.resume_path })
      setFile(null)
      setTimeout(() => {
        getCVAnalysis()
          .then(data => { setAnalysis(data); setAnalysisLoading(false) })
          .catch(() => { setAnalysis(null); setAnalysisLoading(false) })
      }, 2000)
      localStorage.setItem('irs_user', JSON.stringify({ ...stored, has_resume: true }))
    } catch (err) {
      setUploadErr(err.message)
      setAnalysisLoading(false)
    } finally {
      setUploading(false)
    }
  }

  const extracted = analysis ? {
    skills: analysis.skills_extracted || [],
    preview: analysis.cv_text_preview,
    analysedAt: analysis.analysed_at,
    filename: analysis.cv_filename,
  } : null

  const hasCV = status?.has_resume

  return (
    <div className="cp-profile">
      <header className="cp-page-header">
        <h1>Profile / CV</h1>
        <p>Upload your resume and view extracted information</p>
      </header>

      <div className="cp-card">
        <h2 className="cp-card-title">My CV / Resume</h2>
        {status === null ? (
          <p style={{ color: 'var(--cp-text-light)', fontSize: 14 }}>Loading...</p>
        ) : hasCV ? (
          <div className="cp-profile-cv-row">
            <div className="cp-profile-icon">
              <IconFileText size={24} strokeWidth={2} />
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ fontWeight: 700, color: 'var(--cp-text)', fontSize: 14 }}>CV on file</p>
              <p style={{ fontSize: 12, color: 'var(--cp-text-muted)', marginTop: 2 }}>
                {status.resume_path?.split('/').pop()}
              </p>
            </div>
            <div className="cp-profile-cv-actions">
              <span className="cp-tag cp-tag--applied">Uploaded</span>
              <button
                type="button"
                className="cp-btn-sm cp-btn-sm--primary"
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={14} strokeWidth={2} style={{ marginRight: 6, verticalAlign: -2 }} />
                Update CV
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx"
                style={{ display: 'none' }}
                onChange={e => e.target.files[0] && handleFile(e.target.files[0])}
              />
            </div>
          </div>
        ) : (
          <div className="cp-profile-cv-row">
            <div className="cp-profile-icon cp-profile-icon--warn">
              <IconFileText size={24} strokeWidth={2} />
            </div>
            <p style={{ color: 'var(--cp-danger)', fontSize: 14, fontWeight: 600 }}>
              No CV uploaded yet. Upload one to apply for jobs.
            </p>
          </div>
        )}
      </div>

      {(!hasCV || file) && (
        <div className="form-card" style={{ maxWidth: 'none', padding: 24 }}>
          {uploadErr && <div className="alert alert-error">{uploadErr}</div>}

          <form onSubmit={handleUpload} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {(!hasCV || file) && (
              <div
                className={`cp-resume-dropzone ${dragOver ? 'is-drag-over' : ''} ${file ? 'has-file' : ''}`}
                onDragOver={e => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={e => { e.preventDefault(); setDragOver(false); e.dataTransfer.files[0] && handleFile(e.dataTransfer.files[0]) }}
                onClick={() => document.getElementById('profile-resume-input').click()}
                role="button"
                tabIndex={0}
                onKeyDown={e => e.key === 'Enter' && document.getElementById('profile-resume-input').click()}
              >
                <input
                  id="profile-resume-input"
                  type="file"
                  accept=".pdf,.doc,.docx"
                  style={{ display: 'none' }}
                  onChange={e => e.target.files[0] && handleFile(e.target.files[0])}
                />
                {file ? (
                  <>
                    <IconFileText size={32} strokeWidth={1.75} style={{ color: 'var(--cp-accent)', marginBottom: 8 }} />
                    <p className="cp-dropzone-filename">{file.name}</p>
                    <p className="cp-dropzone-size">{(file.size / 1024).toFixed(0)} KB</p>
                    <span className="cp-dropzone-change">Click to change</span>
                  </>
                ) : (
                  <>
                    <IconUpload size={32} strokeWidth={1.75} style={{ color: 'var(--cp-accent)', marginBottom: 8 }} />
                    <p className="cp-dropzone-text">Drag & drop your CV here</p>
                    <p className="cp-dropzone-sub">or click to browse</p>
                    <p className="cp-dropzone-hint">PDF, DOC, DOCX — max 5MB</p>
                  </>
                )}
              </div>
            )}

            {hasCV && file && (
              <div className="cp-profile-file-pill">
                <IconFileText size={20} strokeWidth={2} style={{ color: 'var(--cp-accent)', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <p className="cp-profile-file-pill-name">{file.name}</p>
                  <p style={{ fontSize: 11, color: 'var(--cp-text-muted)' }}>{(file.size / 1024).toFixed(0)} KB</p>
                </div>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--cp-text-muted)', padding: 4 }}
                  aria-label="Remove file"
                >
                  <IconClose size={18} strokeWidth={2} />
                </button>
              </div>
            )}

            {file && (
              <div className="form-actions">
                {hasCV && (
                  <button type="button" className="btn-cancel" onClick={() => setFile(null)}>
                    Cancel
                  </button>
                )}
                <button type="submit" className="btn-submit" disabled={uploading}>
                  {uploading ? 'Uploading & scanning...' : (hasCV ? 'Update CV' : 'Upload CV')}
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {(analysisLoading || extracted) && (
        <div className="cp-analysis-card">
          <div className="cp-analysis-header">
            <h3>Extracted profile information</h3>
            <p>
              {extracted
                ? `Last analysed: ${new Date(extracted.analysedAt).toLocaleString()}`
                : 'Analysing your CV...'}
            </p>
          </div>

          {analysisLoading && (
            <div className="cp-analysis-loading">
              <div className="cp-spinner" aria-hidden />
              <div className="cp-analysis-loading-title">Extracting your information...</div>
              <div className="cp-analysis-loading-sub">Reading skills, education, experience from your CV</div>
            </div>
          )}

          {!analysisLoading && extracted && (
            <div className="cp-analysis-body">
              <BestMatchJobs skills={extracted.skills} />

              {extracted.skills.length > 0 && (
                <div>
                  <div className="cp-profile-section-title">
                    Skills detected ({extracted.skills.length})
                  </div>
                  <div className="cp-job-skills">
                    {extracted.skills.map(s => (
                      <span key={s} className="cp-skill cp-skill--detected">{s}</span>
                    ))}
                  </div>
                </div>
              )}

              {extracted.preview && (
                <div>
                  <div className="cp-profile-section-title">CV text preview</div>
                  <div className="cp-profile-preview">
                    <pre>{extracted.preview}</pre>
                  </div>
                </div>
              )}

              <div className="cp-profile-filename">File: {extracted.filename}</div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
