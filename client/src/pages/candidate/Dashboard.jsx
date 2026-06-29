import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCandidateStats, getResumeStatus, getCompletenessScore, getAllJobsForCandidate, applyForJob, getMyApplications } from '../../api'
import ScreeningModal from './ScreeningModal'
import { IconSearch, IconGraduation, IconBriefcase, IconCalendar, IconClose, IconUpload, IconCheckCircle, IconXCircle } from '../../components/Icons'

const EDU_LABEL = { high_school: 'High School', diploma: 'Diploma', bachelor: "Bachelor's", master: "Master's", phd: 'PhD' }
const daysLeft = (d) => Math.ceil((new Date(d) - new Date()) / 86400000)

const matchClass = (score) => {
  if (score >= 70) return 'cp-job-match--high'
  if (score >= 40) return 'cp-job-match--mid'
  return 'cp-job-match--low'
}

export default function CandidateDashboard() {
  const navigate = useNavigate()
  const [stats,        setStats]        = useState({ total: 0, shortlisted: 0, not_shortlisted: 0 })
  const [resumeStatus, setResumeStatus] = useState(null)
  const [completeness, setCompleteness] = useState(null)
  const [jobs,         setJobs]         = useState([])
  const [myAppIds,     setMyAppIds]     = useState([])
  const [applying,     setApplying]     = useState(null)
  const [justApplied,  setJustApplied]  = useState([])
  const [jobSearch,    setJobSearch]    = useState('')
  const [resultModal,  setResultModal]  = useState(null)
  const [detailJob,    setDetailJob]    = useState(null)

  const stored      = JSON.parse(localStorage.getItem('irs_user') || '{}')
  const displayName = stored.full_name || stored.name || 'Candidate'
  const hour        = new Date().getHours()
  const greeting    = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  useEffect(() => {
    Promise.all([getCandidateStats(), getResumeStatus(), getCompletenessScore(), getAllJobsForCandidate(), getMyApplications()])
      .then(([s, r, c, j, apps]) => {
        setStats(s); setResumeStatus(r); setCompleteness(c)
        setJobs(j); setMyAppIds(apps.map(a => a.job_id))
      })
      .catch(console.error)
  }, [])

  const handleApply = async (job) => {
    if (!resumeStatus?.has_resume) { navigate('/candidate/profile'); return }
    setApplying(job.id)
    try {
      const res = await applyForJob(job.id)
      setJustApplied(p => [...p, job.id])
      setStats(s => ({ ...s, total: (s.total || 0) + 1 }))
      setResultModal({
        result: res.screening || { screened: false, status: 'pending', no_cv: false },
        jobTitle: job.title,
        deadline: job.deadline,
      })
    } catch (err) { alert(err.message) }
    finally { setApplying(null) }
  }

  const isApplied    = (id) => myAppIds.includes(id) || justApplied.includes(id)
  const filteredJobs = jobs
    .filter(j => !jobSearch || j.title.toLowerCase().includes(jobSearch.toLowerCase()) || j.location?.toLowerCase().includes(jobSearch.toLowerCase()))
    .slice(0, 8)

  const { score = 0, items = {} } = completeness || {}
  const pending = Math.max(0, (stats.total || 0) - (stats.shortlisted || 0) - (stats.not_shortlisted || 0))

  const profileItems = [
    { label: 'Education', done: !!items.education },
    { label: 'Upload CV', done: !!items.resume_path },
  ]

  const radius = 30
  const circ   = 2 * Math.PI * radius
  const offset = circ * (1 - score / 100)

  const summaryStats = [
    { label: 'Total Applied', value: stats.total, valueClass: 'cp-dash-stat-value--dark', fillClass: 'cp-dash-stat-fill--dark' },
    { label: 'Shortlisted', value: stats.shortlisted, valueClass: 'cp-dash-stat-value--accent', fillClass: 'cp-dash-stat-fill--accent' },
    { label: 'Pending Review', value: pending, valueClass: 'cp-dash-stat-value--warn', fillClass: 'cp-dash-stat-fill--warn' },
  ]

  return (
    <>
    <div className="cp-dashboard">

      <div className="cp-dashboard-main">

        <div className="cp-hero">
          <p className="cp-hero-greeting">{greeting}</p>
          <h1>{displayName}</h1>
          <p className="cp-hero-sub">Resume Screening System · Candidate Portal</p>
        </div>

        <div className="cp-card">
          <div className="cp-jobs-header">
            <h2 className="cp-card-title" style={{ marginBottom: 0 }}>
              Available Jobs
              <span className="cp-count-badge">{jobs.length}</span>
            </h2>
            <div className="cp-search-inline">
              <IconSearch size={16} strokeWidth={2} />
              <input
                value={jobSearch}
                onChange={e => setJobSearch(e.target.value)}
                placeholder="Search jobs..."
                aria-label="Search jobs"
              />
            </div>
          </div>

          {!resumeStatus?.has_resume && (
            <div className="cp-alert-warn">
              <span>Upload your CV first to apply.</span>
              <button type="button" className="cp-link-btn" onClick={() => navigate('/candidate/profile')}>
                Upload now →
              </button>
            </div>
          )}

          {filteredJobs.length === 0 ? (
            <p className="cp-dash-empty">
              {jobSearch ? 'No jobs match your search.' : 'No open positions at the moment.'}
            </p>
          ) : (
            <div className="cp-jobs-list">
              {filteredJobs.map(job => {
                const applied = isApplied(job.id)
                const days    = daysLeft(job.deadline)
                const urgent  = days <= 3 && days >= 0
                const closed  = days < 0
                const skills  = job.required_skills ? job.required_skills.split(',').map(s => s.trim()) : []
                const matched = Array.isArray(job.matchedSkills) ? job.matchedSkills : []
                const rowClass = [
                  'cp-job-row',
                  applied && 'is-applied',
                  urgent && !applied && 'is-urgent',
                  closed && 'is-closed',
                ].filter(Boolean).join(' ')

                return (
                  <div key={job.id} className={rowClass}>
                    <div className="cp-job-row-inner">
                      <div className="cp-job-body">
                        <div className="cp-job-title-row">
                          <span className="cp-job-title">{job.title}</span>
                          {urgent && !closed && <span className="cp-tag cp-tag--warn">{days}d left</span>}
                        </div>
                        <div className="cp-job-meta">
                          {job.location && <span>{job.location}</span>}
                          <span>Posted: {job.created_at?.split('T')[0]}</span>
                          <span>Deadline: {job.deadline?.split('T')[0]}</span>
                        </div>
                      </div>
                      <div className="cp-job-actions">
                        <button type="button" className="cp-btn-sm cp-btn-sm--outline" onClick={() => setDetailJob(job)}>
                          Details
                        </button>
                        <button
                          type="button"
                          className="cp-btn-sm cp-btn-sm--primary"
                          onClick={() => !applied && !closed && handleApply(job)}
                          disabled={applied || closed || applying === job.id}
                        >
                          {applying === job.id ? '...' : applied ? 'Applied' : closed ? 'Closed' : 'Apply →'}
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
              {jobs.length > 8 && (
                <button type="button" className="cp-dash-view-all" onClick={() => navigate('/candidate/all-jobs')}>
                  View all {jobs.length} jobs →
                </button>
              )}
            </div>
          )}
        </div>

      </div>

      <aside className="cp-dashboard-aside">

        <div className="cp-card">
          <div className="cp-dash-widget-title">My CV / Resume</div>
          <div className={`cp-dash-cv-badge ${resumeStatus?.has_resume ? 'cp-dash-cv-badge--ok' : 'cp-dash-cv-badge--missing'}`}>
            {resumeStatus?.has_resume
              ? <IconCheckCircle size={18} strokeWidth={2} />
              : <IconXCircle size={18} strokeWidth={2} />}
            {resumeStatus?.has_resume ? 'CV uploaded' : 'No CV uploaded yet'}
          </div>
          <button
            type="button"
            className="cp-btn-sm cp-btn-sm--primary"
            style={{ width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '11px 14px' }}
            onClick={() => navigate('/candidate/profile')}
          >
            <IconUpload size={16} strokeWidth={2} />
            {resumeStatus?.has_resume ? 'Update CV' : 'Upload CV'}
          </button>
        </div>

        <div className="cp-dash-completeness">
          <div className="cp-dash-completeness-label">Profile Completeness</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <svg width="90" height="90" style={{ transform: 'rotate(-90deg)' }} aria-hidden>
                <circle cx="45" cy="45" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
                <circle cx="45" cy="45" r={radius} fill="none"
                  stroke="url(#pgSideDash)" strokeWidth="7"
                  strokeDasharray={circ} strokeDashoffset={offset}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.4,0,0.2,1)' }}
                />
                <defs>
                  <linearGradient id="pgSideDash" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#e85d4c" />
                    <stop offset="100%" stopColor="#f4a89a" />
                  </linearGradient>
                </defs>
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: 16, fontWeight: 900, color: '#fff', lineHeight: 1 }}>{score}%</span>
                <span style={{ fontSize: 8, color: 'rgba(255,255,255,0.4)', marginTop: 2, letterSpacing: 1 }}>DONE</span>
              </div>
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {profileItems.map(item => (
                <div key={item.label} className="cp-dash-completeness-row">
                  <span className={`cp-dash-completeness-item-label ${item.done ? 'done' : 'pending'}`}>
                    {item.label}
                  </span>
                  {item.done
                    ? <span className="cp-dash-completeness-check" aria-label="Complete">✓</span>
                    : <span style={{ color: 'rgba(255,255,255,0.18)', fontSize: 10 }}>—</span>
                  }
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="cp-card">
          <div className="cp-dash-summary-title">Application Summary</div>
          <div className="cp-dash-stat-list">
            {summaryStats.map(s => (
              <div key={s.label}>
                <div className="cp-dash-stat-row">
                  <span className="cp-dash-stat-label">{s.label}</span>
                  <span className={`cp-dash-stat-value ${s.valueClass}`}>{s.value ?? 0}</span>
                </div>
                <div className="cp-dash-stat-track">
                  <div
                    className={`cp-dash-stat-fill ${s.fillClass}`}
                    style={{ width: stats.total > 0 ? `${Math.round(((s.value || 0) / stats.total) * 100)}%` : '0%' }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

      </aside>
    </div>

      {resultModal && (
        <ScreeningModal
          result={resultModal.result}
          jobTitle={resultModal.jobTitle}
          deadline={resultModal.deadline}
          onClose={() => setResultModal(null)}
        />
      )}

      {detailJob && (
        <div className="modal-overlay" onClick={() => setDetailJob(null)}>
          <div className="modal cp-modal-job" onClick={e => e.stopPropagation()}>
            <div className="cp-modal-job-header">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div>
                  <h2>{detailJob.title}</h2>
                  <p>
                    {detailJob.location && detailJob.location}
                    {detailJob.job_type && ` · ${detailJob.job_type.replace('_', ' ')}`}
                  </p>
                </div>
                <button type="button" className="cp-modal-close" onClick={() => setDetailJob(null)} aria-label="Close">
                  <IconClose size={18} strokeWidth={2} />
                </button>
              </div>
            </div>

            <div className="cp-modal-job-body">
              {detailJob.description && (
                <div>
                  <div className="cp-modal-section-title">Job Description</div>
                  <div className="cp-modal-desc">{detailJob.description}</div>
                </div>
              )}

              {detailJob.required_skills && (
                <div>
                  <div className="cp-modal-section-title">Required Skills</div>
                  <div className="cp-job-skills">
                    {detailJob.required_skills.split(',').map(s => s.trim()).filter(Boolean).map(s => (
                      <span key={s} className="cp-skill cp-skill--match">{s}</span>
                    ))}
                  </div>
                </div>
              )}

              <div className="cp-modal-req-grid">
                {detailJob.required_experience > 0 && (
                  <div className="cp-modal-req-chip">
                    <IconBriefcase size={18} strokeWidth={2} />
                    <div>
                      <div className="cp-modal-req-chip-label">Experience</div>
                      <div className="cp-modal-req-chip-value">{detailJob.required_experience}+ years</div>
                    </div>
                  </div>
                )}
                {detailJob.required_education && (
                  <div className="cp-modal-req-chip">
                    <IconGraduation size={18} strokeWidth={2} />
                    <div>
                      <div className="cp-modal-req-chip-label">Education</div>
                      <div className="cp-modal-req-chip-value">{EDU_LABEL[detailJob.required_education] || detailJob.required_education}</div>
                    </div>
                  </div>
                )}
                {detailJob.deadline && (
                  <div className="cp-modal-req-chip">
                    <IconCalendar size={18} strokeWidth={2} />
                    <div>
                      <div className="cp-modal-req-chip-label">Deadline</div>
                      <div className="cp-modal-req-chip-value">{detailJob.deadline?.split('T')[0]}</div>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                className="cp-btn-sm cp-btn-sm--primary"
                style={{ width: '100%', padding: '12px', fontSize: 14 }}
                onClick={() => {
                  if (!isApplied(detailJob.id) && daysLeft(detailJob.deadline) >= 0) {
                    handleApply(detailJob)
                    setDetailJob(null)
                  }
                }}
                disabled={isApplied(detailJob.id) || daysLeft(detailJob.deadline) < 0 || applying === detailJob.id}
              >
                {isApplied(detailJob.id) ? 'Already applied' : daysLeft(detailJob.deadline) < 0 ? 'Deadline passed' : applying === detailJob.id ? 'Applying...' : 'Apply for this job →'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
