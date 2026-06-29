import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAllJobsForCandidate, applyForJob, getResumeStatus, getMyApplications } from '../../api'
import ScreeningModal from './ScreeningModal'
import { IconSearch, IconBriefcase, IconClose } from '../../components/Icons'

const EDU_LABEL = {
  high_school: 'High School', diploma: 'Diploma',
  bachelor: "Bachelor's", master: "Master's", phd: 'PhD',
}
const TYPE_LABEL = {
  full_time: 'Full Time', part_time: 'Part Time',
  contract: 'Contract', internship: 'Internship',
}
const deadlinePassed = (d) => d && new Date(d) < new Date()
const daysLeft = (d) => {
  if (!d || deadlinePassed(d)) return -1
  return Math.ceil((new Date(d) - new Date()) / 86400000)
}

export default function AllJobs() {
  const navigate = useNavigate()

  const [jobs, setJobs] = useState([])
  const [resumeStatus, setResumeStatus] = useState(null)
  const [myApps, setMyApps] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [eduFilter, setEduFilter] = useState('all')
  const [sortBy, setSortBy] = useState('deadline')
  const [confirmModal, setConfirmModal] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [resultModal, setResultModal] = useState(null)
  const [justApplied, setJustApplied] = useState([])

  useEffect(() => {
    Promise.all([getAllJobsForCandidate(), getResumeStatus(), getMyApplications()])
      .then(([j, r, apps]) => { setJobs(j); setResumeStatus(r); setMyApps(apps.map(a => a.job_id)) })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const filtered = jobs
    .filter(j => {
      const q = search.toLowerCase()
      const matchQ = !q || j.title.toLowerCase().includes(q) ||
        j.location?.toLowerCase().includes(q) || j.required_skills?.toLowerCase().includes(q)
      const matchType = typeFilter === 'all' || j.job_type === typeFilter
      const matchEdu = eduFilter === 'all' || j.required_education === eduFilter
      return matchQ && matchType && matchEdu
    })
    .sort((a, b) => {
      if (sortBy === 'match') return (b.matchScore || 0) - (a.matchScore || 0)
      if (sortBy === 'deadline') return new Date(a.deadline) - new Date(b.deadline)
      if (sortBy === 'title') return a.title.localeCompare(b.title)
      return 0
    })

  const isApplied = (id) => myApps.includes(id) || justApplied.includes(id)

  const openConfirm = (job) => {
    if (!resumeStatus?.has_resume) {
      if (window.confirm('You need to upload your CV before applying. Go to Profile page?'))
        navigate('/candidate/profile')
      return
    }
    setConfirmModal(job)
  }

  const handleApply = async () => {
    setSubmitting(true)
    try {
      const res = await applyForJob(confirmModal.id)
      setJustApplied(p => [...p, confirmModal.id])
      setConfirmModal(null)
      setResultModal({
        result: res.screening || { screened: false, status: 'pending', no_cv: false },
        jobTitle: confirmModal.title,
        deadline: confirmModal.deadline,
      })
    } catch (err) {
      alert(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="cp-browse-jobs">

      <header className="cp-page-header">
        <h1>Browse jobs</h1>
        <p>Every open position you can apply to. Results are available after each posting closes.</p>
      </header>

      {!loading && resumeStatus && !resumeStatus.has_resume && (
        <div className="cp-alert-warn" style={{ marginBottom: 20 }}>
          <div>
            <strong>Upload your CV to apply</strong>
            <p style={{ margin: '4px 0 0', fontWeight: 500 }}>You need a CV uploaded to apply for open roles.</p>
          </div>
          <button type="button" className="cp-btn-sm cp-btn-sm--dark" onClick={() => navigate('/candidate/profile')}>
            Upload CV →
          </button>
        </div>
      )}

      <div className="cp-browse-toolbar">
        <div className="search-wrap">
          <IconSearch size={18} strokeWidth={2} />
          <input
            className="search-input"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by title, location, skills..."
            aria-label="Search jobs"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--cp-text-muted)', padding: 4 }}
              aria-label="Clear search"
            >
              <IconClose size={16} strokeWidth={2} />
            </button>
          )}
        </div>
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="filter-select">
          <option value="all">All types</option>
          <option value="full_time">Full time</option>
          <option value="part_time">Part time</option>
          <option value="contract">Contract</option>
          <option value="internship">Internship</option>
        </select>
        <select value={eduFilter} onChange={e => setEduFilter(e.target.value)} className="filter-select">
          <option value="all">All education</option>
          <option value="high_school">High school</option>
          <option value="diploma">Diploma</option>
          <option value="bachelor">Bachelor&apos;s</option>
          <option value="master">Master&apos;s</option>
          <option value="phd">PhD</option>
        </select>
        <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="filter-select">
          <option value="deadline">Sort: deadline</option>
          <option value="match">Sort: best match</option>
          <option value="title">Sort: title A–Z</option>
        </select>
        <span className="cp-browse-count">
          {filtered.length} job{filtered.length !== 1 ? 's' : ''}
        </span>
      </div>

      {loading ? (
        <p className="cp-dash-empty">Loading jobs...</p>
      ) : filtered.length === 0 ? (
        <div className="cp-browse-empty">
          <h3>No jobs found</h3>
          <p>Try adjusting your search or filters.</p>
        </div>
      ) : (
        <div className="cp-jobs-list">
          {filtered.map(job => {
            const applied = isApplied(job.id)
            const days = daysLeft(job.deadline)
            const skills = job.required_skills ? job.required_skills.split(',').map(s => s.trim()) : []
            const matched = Array.isArray(job.matchedSkills) ? job.matchedSkills : []
            const closed = job.status === 'closed' || deadlinePassed(job.deadline)
            const urgent = !closed && days <= 3 && days >= 0
            const rowClass = [
              'cp-job-row',
              applied && 'is-applied',
              urgent && !applied && !closed && 'is-urgent',
              closed && 'is-closed',
            ].filter(Boolean).join(' ')

            return (
              <div key={job.id} className={rowClass}>
                <div className="cp-job-row-inner">
                  <div
                    className="cp-profile-icon cp-browse-job-icon"
                    style={{ width: 48, height: 48, borderRadius: 12 }}
                    aria-hidden
                  >
                    <IconBriefcase size={22} strokeWidth={1.75} />
                  </div>
                  <div className="cp-job-body">
                    <div className="cp-job-title-row">
                      <h3 className="cp-job-title" style={{ margin: 0 }}>{job.title}</h3>
                      <span className="cp-tag cp-tag--type">{TYPE_LABEL[job.job_type] || job.job_type}</span>
                      {applied && <span className="cp-tag cp-tag--applied">Applied</span>}
                      {urgent && !closed && <span className="cp-tag cp-tag--muted">{days}d left</span>}
                      {closed && <span className="cp-tag cp-tag--muted">Closed</span>}
                    </div>
                    <div className="cp-job-meta">
                      {job.location && <span>{job.location}</span>}
                      <span>{EDU_LABEL[job.required_education] || job.required_education}</span>
                      <span>{job.required_experience}+ yrs exp</span>
                      <span style={{ fontWeight: urgent ? 700 : 500, color: closed ? 'var(--cp-text-light)' : 'var(--cp-text-muted)' }}>
                        {closed ? 'Deadline passed' : `${days}d left`}
                      </span>
                    </div>
                    <div className="cp-job-skills">
                      {skills.slice(0, 6).map(s => {
                        const isMatch = matched.map(m => m.toLowerCase()).includes(s.toLowerCase())
                        return (
                          <span key={s} className={isMatch ? 'cp-skill cp-skill--match' : 'cp-skill'}>{s}</span>
                        )
                      })}
                      {skills.length > 6 && <span className="cp-skill">+{skills.length - 6} more</span>}
                    </div>
                  </div>
                  <div className="cp-job-actions">
                    <button
                      type="button"
                      className={`cp-btn-sm ${applied || closed ? 'cp-btn-sm--primary' : 'cp-btn-sm--dark'}`}
                      onClick={() => !applied && !closed && openConfirm(job)}
                      disabled={applied || closed}
                    >
                      {applied ? 'Applied' : closed ? 'Closed' : 'Apply now →'}
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {confirmModal && (
        <div className="modal-overlay" onClick={() => !submitting && setConfirmModal(null)}>
          <div className="modal cp-modal-job" onClick={e => e.stopPropagation()} style={{ maxWidth: 460, padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div className="cp-profile-icon" style={{ width: 44, height: 44 }}>
                <IconBriefcase size={20} strokeWidth={2} />
              </div>
              <div>
                <h3 style={{ fontSize: 17, fontWeight: 700, color: 'var(--cp-dark)', marginBottom: 2 }}>{confirmModal.title}</h3>
                <p style={{ fontSize: 13, color: 'var(--cp-text-muted)', margin: 0 }}>
                  {confirmModal.location} · {TYPE_LABEL[confirmModal.job_type]}
                </p>
              </div>
            </div>

            <div className="cp-browse-confirm-note">
              Your application will be submitted. Screening runs after the job deadline; you will be notified by email.
            </div>

            {confirmModal.matchScore > 0 && (
              <div className="cp-browse-confirm-match">
                Your profile matches <strong>{confirmModal.matchScore}%</strong> overall
                (skills, education, experience{confirmModal.fieldOfStudyScore != null ? ', field of study' : ''}).
              </div>
            )}

            <div className="form-actions" style={{ marginTop: 8 }}>
              <button type="button" className="btn-cancel" onClick={() => setConfirmModal(null)} disabled={submitting}>
                Cancel
              </button>
              <button type="button" className="btn-submit cp-btn-sm--dark" style={{ padding: '10px 24px' }} onClick={handleApply} disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit application →'}
              </button>
            </div>
          </div>
        </div>
      )}

      {resultModal && (
        <ScreeningModal
          result={resultModal.result}
          jobTitle={resultModal.jobTitle}
          deadline={resultModal.deadline}
          onClose={() => setResultModal(null)}
        />
      )}
    </div>
  )
}
