import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getMatchingJobs, applyForJob, getResumeStatus } from '../../api'

export default function MatchingJobs() {
  const navigate = useNavigate()
  const [jobs,         setJobs]         = useState([])
  const [resumeStatus, setResumeStatus] = useState(null)
  const [loading,      setLoading]      = useState(true)
  const [applied,      setApplied]      = useState([])
  const [modal,        setModal]        = useState(null)
  const [submitting,   setSubmitting]   = useState(false)
  const [submitted,    setSubmitted]    = useState(false)

  useEffect(() => {
    Promise.all([getMatchingJobs(), getResumeStatus()])
      .then(([j, r]) => { setJobs(j); setResumeStatus(r) })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const openApply = (job) => {
    if (!resumeStatus?.has_resume) {
      if (window.confirm('You need to upload your CV before applying. Go to My CV page now?')) {
        navigate('/candidate/profile')
      }
      return
    }
    setSubmitted(false)
    setModal(job)
  }

  const handleApply = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await applyForJob(modal.id)
      setApplied([...applied, modal.id])
      setSubmitted(true)
      setTimeout(() => setModal(null), 2500)
    } catch (err) {
      alert(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <header className="cp-page-header" style={{ marginBottom: 20 }}>
        <h1>Matching jobs</h1>
        <p>Roles that align with your skills and education from your profile.</p>
      </header>

      {/* CV warning */}
      {!loading && resumeStatus && !resumeStatus.has_resume && (
        <div className="cv-banner" style={{ marginBottom: 20 }}>
          <div className="cv-banner-left">
            <span className="cv-banner-icon" aria-hidden="true">!</span>
            <div>
              <strong>CV required to apply</strong>
              <p>Upload your CV first so the system can screen your application.</p>
            </div>
          </div>
          <button className="cv-banner-btn" onClick={() => navigate('/candidate/profile')}>
            Upload CV →
          </button>
        </div>
      )}

      <div className="ai-notice" style={{ marginBottom: 20 }}>
        Only jobs that match your skills and education level are shown here.
        After the deadline, screening will automatically decide shortlisting.
      </div>

      {loading ? (
        <p style={{ color: 'var(--text-light)' }}>Loading matching jobs...</p>
      ) : jobs.length === 0 ? (
        <div className="section-card" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ color: 'var(--text-light)' }}>No matching jobs found based on your current profile.</p>
        </div>
      ) : (
        <div className="jobs-grid">
          {jobs.map(job => {
            const isApplied = applied.includes(job.id)
            const skills = Array.isArray(job.matchedSkills) ? job.matchedSkills : []
            return (
              <div className="job-card" key={job.id}>
                <div className="job-card-header">
                  <h3>{job.title}</h3>
                </div>
                <div className="job-meta">
                  <span>{job.location}</span>
                  <span>🕐 {job.job_type?.replace('_', ' ')}</span>
                  <span>Deadline: {job.deadline?.split('T')[0]}</span>
                </div>
                <div className="job-skills">
                  <span className="skills-label">Matched skills:</span>
                  {skills.map(s => <span key={s} className="skill-tag">{s}</span>)}
                </div>
                <button
                  className={`btn-apply ${isApplied ? 'applied' : ''}`}
                  onClick={() => !isApplied && openApply(job)}
                  disabled={isApplied}
                >
                  {isApplied ? 'Applied' : 'Apply Now'}
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* Apply modal */}
      {modal && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">Apply for {modal.title}</h3>
            {submitted ? (
              <div className="alert alert-success">
                ✅ Application submitted! Screening will screen your CV after the deadline ({modal.deadline?.split('T')[0]}).
              </div>
            ) : (
              <form onSubmit={handleApply} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Your uploaded CV will be used by the system to evaluate your application.
                </p>
                <div className="ai-notice">
                  After <strong>{modal.deadline?.split('T')[0]}</strong>, screening will automatically
                  analyze your CV against the job requirements and notify you whether you are{' '}
                  <strong>Shortlisted</strong> or <strong>Not Shortlisted</strong>.
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn-cancel" onClick={() => setModal(null)}>Cancel</button>
                  <button type="submit" className="btn-submit" style={{ background: 'linear-gradient(135deg, var(--secondary), var(--secondary-dark))' }} disabled={submitting}>
                    {submitting ? 'Submitting...' : 'Submit Application'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
