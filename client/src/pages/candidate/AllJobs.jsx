import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAllJobsForCandidate, applyForJob, getResumeStatus, getMyApplications } from '../../api'

const EDU_LABEL = {
  high_school: 'High School',
  diploma:     'Diploma',
  bachelor:    "Bachelor's",
  master:      "Master's",
  phd:         'PhD',
}

const TYPE_LABEL = {
  full_time:   'Full Time',
  part_time:   'Part Time',
  contract:    'Contract',
  internship:  'Internship',
}

const daysLeft = (d) => Math.ceil((new Date(d) - new Date()) / 86400000)

export default function AllJobs() {
  const navigate = useNavigate()

  const [jobs,         setJobs]         = useState([])
  const [resumeStatus, setResumeStatus] = useState(null)
  const [myApps,       setMyApps]       = useState([])   // already-applied job ids
  const [loading,      setLoading]      = useState(true)
  const [search,       setSearch]       = useState('')
  const [typeFilter,   setTypeFilter]   = useState('all')
  const [eduFilter,    setEduFilter]    = useState('all')
  const [sortBy,       setSortBy]       = useState('deadline')
  const [modal,        setModal]        = useState(null)
  const [submitting,   setSubmitting]   = useState(false)
  const [justApplied,  setJustApplied]  = useState([])

  useEffect(() => {
    Promise.all([getAllJobsForCandidate(), getResumeStatus(), getMyApplications()])
      .then(([j, r, apps]) => {
        setJobs(j)
        setResumeStatus(r)
        setMyApps(apps.map(a => a.job_id))
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  // ── Filter + sort ──
  const filtered = jobs
    .filter(j => {
      const q = search.toLowerCase()
      const matchQ = !q ||
        j.title.toLowerCase().includes(q) ||
        j.location?.toLowerCase().includes(q) ||
        j.required_skills?.toLowerCase().includes(q)
      const matchType = typeFilter === 'all' || j.job_type === typeFilter
      const matchEdu  = eduFilter  === 'all' || j.required_education === eduFilter
      return matchQ && matchType && matchEdu
    })
    .sort((a, b) => {
      if (sortBy === 'match')    return (b.matchScore || 0) - (a.matchScore || 0)
      if (sortBy === 'deadline') return new Date(a.deadline) - new Date(b.deadline)
      if (sortBy === 'title')    return a.title.localeCompare(b.title)
      return 0
    })

  const isApplied = (id) => myApps.includes(id) || justApplied.includes(id)

  const openModal = (job) => {
    if (!resumeStatus?.has_resume) {
      if (window.confirm('You need to upload your CV before applying. Go to Profile page?'))
        navigate('/candidate/profile')
      return
    }
    setModal({ job, done: false })
  }

  const handleApply = async () => {
    setSubmitting(true)
    try {
      await applyForJob(modal.job.id)
      setJustApplied(p => [...p, modal.job.id])
      setModal(m => ({ ...m, done: true }))
      setTimeout(() => setModal(null), 2200)
    } catch (err) {
      alert(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const matchColor = (score) => {
    if (score >= 70) return { bg: 'var(--secondary-light)', color: 'var(--secondary-dark)' }
    if (score >= 40) return { bg: 'var(--warning-light)',   color: '#d97706' }
    return              { bg: '#f1f5f9',                    color: 'var(--text-muted)' }
  }

  return (
    <div style={{ padding: '24px 28px', maxWidth: 1200, margin: '0 auto' }}>

      {/* ── Header ── */}
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)', marginBottom: 4 }}>
          All Job Postings
        </h2>
        <p style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 500 }}>
          Browse every open position. Your match score is shown based on your profile skills.
        </p>
      </div>

      {/* ── CV warning ── */}
      {!loading && resumeStatus && !resumeStatus.has_resume && (
        <div className="cv-banner" style={{ marginBottom: 20 }}>
          <div className="cv-banner-left">
            <span className="cv-banner-icon">⚠️</span>
            <div>
              <strong>Upload your CV to apply</strong>
              <p>You can browse all jobs, but you need a CV uploaded to submit applications.</p>
            </div>
          </div>
          <button className="cv-banner-btn" onClick={() => navigate('/candidate/profile')}>
            Upload CV →
          </button>
        </div>
      )}

      {/* ── Toolbar ── */}
      <div style={{
        background: '#fff',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)',
        padding: '16px 20px',
        marginBottom: 22,
        display: 'flex',
        gap: 12,
        flexWrap: 'wrap',
        alignItems: 'center',
        boxShadow: 'var(--shadow-sm)',
      }}>
        {/* Search */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'var(--bg)', border: '1.5px solid var(--border)',
          borderRadius: 'var(--radius)', padding: '9px 14px',
          flex: 1, minWidth: 200,
        }}>
          <span style={{ fontSize: 16 }}>🔍</span>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by title, location, skills..."
            style={{ border: 'none', outline: 'none', fontSize: 14, background: 'transparent', width: '100%', fontFamily: 'var(--sans)' }}
          />
          {search && (
            <button onClick={() => setSearch('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: 16, padding: 0 }}>✕</button>
          )}
        </div>

        {/* Type filter */}
        <select
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
          className="filter-select"
          style={{ minWidth: 140 }}
        >
          <option value="all">All Types</option>
          <option value="full_time">Full Time</option>
          <option value="part_time">Part Time</option>
          <option value="contract">Contract</option>
          <option value="internship">Internship</option>
        </select>

        {/* Education filter */}
        <select
          value={eduFilter}
          onChange={e => setEduFilter(e.target.value)}
          className="filter-select"
          style={{ minWidth: 150 }}
        >
          <option value="all">All Education</option>
          <option value="high_school">High School</option>
          <option value="diploma">Diploma</option>
          <option value="bachelor">Bachelor's</option>
          <option value="master">Master's</option>
          <option value="phd">PhD</option>
        </select>

        {/* Sort */}
        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value)}
          className="filter-select"
          style={{ minWidth: 150 }}
        >
          <option value="deadline">Sort: Deadline</option>
          <option value="match">Sort: Best Match</option>
          <option value="title">Sort: Title A–Z</option>
        </select>

        <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 600, marginLeft: 'auto', whiteSpace: 'nowrap' }}>
          {filtered.length} job{filtered.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* ── Job list ── */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-light)', fontSize: 15 }}>
          Loading jobs...
        </div>
      ) : filtered.length === 0 ? (
        <div style={{
          background: '#fff', border: '1px solid var(--border)',
          borderRadius: 'var(--radius-lg)', padding: 56,
          textAlign: 'center', color: 'var(--text-muted)',
          boxShadow: 'var(--shadow-sm)',
        }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🔍</div>
          <p style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>No jobs found</p>
          <p style={{ fontSize: 14 }}>Try adjusting your search or filters.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map(job => {
            const applied   = isApplied(job.id)
            const days      = daysLeft(job.deadline)
            const skills    = job.required_skills ? job.required_skills.split(',').map(s => s.trim()) : []
            const matched   = Array.isArray(job.matchedSkills) ? job.matchedSkills : []
            const mc        = matchColor(job.matchScore || 0)
            const urgent    = days <= 3 && days >= 0
            const closed    = days < 0

            return (
              <div
                key={job.id}
                style={{
                  background: '#fff',
                  border: `1px solid ${applied ? '#a7f3d0' : 'var(--border)'}`,
                  borderLeft: `4px solid ${applied ? 'var(--secondary)' : urgent ? 'var(--danger)' : 'var(--primary)'}`,
                  borderRadius: 'var(--radius-lg)',
                  padding: '20px 24px',
                  boxShadow: 'var(--shadow-sm)',
                  transition: 'var(--transition)',
                  opacity: closed ? 0.6 : 1,
                }}
                onMouseEnter={e => e.currentTarget.style.boxShadow = 'var(--shadow)'}
                onMouseLeave={e => e.currentTarget.style.boxShadow = 'var(--shadow-sm)'}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>

                  {/* Job icon */}
                  <div style={{
                    width: 48, height: 48, borderRadius: 12, flexShrink: 0,
                    background: 'var(--primary-light)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22,
                  }}>💼</div>

                  {/* Main info */}
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                      <h3 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)', margin: 0 }}>{job.title}</h3>
                      <span style={{
                        background: 'var(--purple-light)', color: '#7c3aed',
                        borderRadius: 20, padding: '2px 10px', fontSize: 11, fontWeight: 700,
                        textTransform: 'uppercase', letterSpacing: 0.3,
                      }}>{TYPE_LABEL[job.job_type] || job.job_type}</span>
                      {applied && (
                        <span style={{
                          background: 'var(--secondary-light)', color: 'var(--secondary-dark)',
                          borderRadius: 20, padding: '2px 10px', fontSize: 11, fontWeight: 700,
                        }}>✅ Applied</span>
                      )}
                    </div>

                    {/* Meta row */}
                    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--text-muted)', fontWeight: 500, marginBottom: 10 }}>
                      {job.location && <span>📍 {job.location}</span>}
                      <span>🎓 {EDU_LABEL[job.required_education] || job.required_education}</span>
                      <span>💼 {job.required_experience}+ yrs exp</span>
                      <span style={{ color: urgent ? 'var(--danger)' : closed ? 'var(--text-light)' : 'var(--text-muted)', fontWeight: urgent ? 700 : 500 }}>
                        📅 {closed ? 'Deadline passed' : urgent ? `⚡ ${days}d left` : `${days}d left`}
                      </span>
                    </div>

                    {/* Skills */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {skills.slice(0, 6).map(s => {
                        const isMatch = matched.map(m => m.toLowerCase()).includes(s.toLowerCase())
                        return (
                          <span key={s} style={{
                            background: isMatch ? 'var(--secondary-light)' : 'var(--bg)',
                            color:      isMatch ? 'var(--secondary-dark)'  : 'var(--text-muted)',
                            border:     `1px solid ${isMatch ? '#a7f3d0' : 'var(--border)'}`,
                            borderRadius: 20, padding: '3px 10px',
                            fontSize: 12, fontWeight: isMatch ? 700 : 500,
                          }}>
                            {isMatch && '✓ '}{s}
                          </span>
                        )
                      })}
                      {skills.length > 6 && (
                        <span style={{ background: 'var(--bg)', color: 'var(--text-light)', borderRadius: 20, padding: '3px 10px', fontSize: 12 }}>
                          +{skills.length - 6} more
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right: match + apply */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10, flexShrink: 0 }}>
                    {/* Match score */}
                    <div style={{
                      background: mc.bg, color: mc.color,
                      borderRadius: 'var(--radius)', padding: '8px 14px',
                      textAlign: 'center', minWidth: 80,
                    }}>
                      <div style={{ fontSize: 20, fontWeight: 900, lineHeight: 1 }}>{job.matchScore || 0}%</div>
                      <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 }}>match</div>
                    </div>

                    {/* Apply button */}
                    <button
                      onClick={() => !applied && !closed && openModal(job)}
                      disabled={applied || closed}
                      style={{
                        background: applied
                          ? 'var(--secondary-light)'
                          : closed
                          ? 'var(--bg)'
                          : 'linear-gradient(135deg, var(--primary), var(--primary-dark))',
                        color: applied ? 'var(--secondary-dark)' : closed ? 'var(--text-light)' : '#fff',
                        border: 'none', borderRadius: 'var(--radius)',
                        padding: '10px 20px', fontSize: 13, fontWeight: 700,
                        cursor: applied || closed ? 'default' : 'pointer',
                        fontFamily: 'var(--sans)',
                        transition: 'var(--transition)',
                        boxShadow: applied || closed ? 'none' : '0 4px 12px rgba(99,102,241,0.3)',
                        whiteSpace: 'nowrap',
                      }}
                      onMouseEnter={e => { if (!applied && !closed) e.currentTarget.style.transform = 'translateY(-1px)' }}
                      onMouseLeave={e => { e.currentTarget.style.transform = 'none' }}
                    >
                      {applied ? '✅ Applied' : closed ? 'Closed' : 'Apply Now →'}
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Apply modal ── */}
      {modal && (
        <div
          className="modal-overlay"
          onClick={() => !submitting && setModal(null)}
        >
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
            {modal.done ? (
              <div style={{ textAlign: 'center', padding: '8px 0' }}>
                <div style={{ fontSize: 52, marginBottom: 12 }}>🎉</div>
                <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Application Submitted!</h3>
                <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  Your CV will be screened by the AI model after the deadline on{' '}
                  <strong>{modal.job.deadline?.split('T')[0]}</strong>.
                </p>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                    background: 'var(--primary-light)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22,
                  }}>💼</div>
                  <div>
                    <h3 className="modal-title" style={{ marginBottom: 2 }}>{modal.job.title}</h3>
                    <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
                      📍 {modal.job.location} · {TYPE_LABEL[modal.job.job_type]}
                    </p>
                  </div>
                </div>

                <div className="ai-notice" style={{ marginBottom: 16 }}>
                  🤖 After the deadline (<strong>{modal.job.deadline?.split('T')[0]}</strong>), the AI model
                  will analyze your CV and notify you whether you are <strong>Shortlisted</strong> or{' '}
                  <strong>Not Shortlisted</strong>.
                </div>

                {modal.job.matchScore > 0 && (
                  <div style={{
                    background: 'var(--secondary-light)', border: '1px solid #a7f3d0',
                    borderRadius: 'var(--radius)', padding: '10px 14px',
                    fontSize: 13, color: 'var(--secondary-dark)', fontWeight: 600,
                    marginBottom: 16,
                  }}>
                    ✅ Your profile matches <strong>{modal.job.matchScore}%</strong> of the required skills.
                  </div>
                )}

                <div className="modal-actions">
                  <button className="btn-cancel" onClick={() => setModal(null)}>Cancel</button>
                  <button
                    className="btn-submit"
                    style={{ background: 'linear-gradient(135deg, var(--secondary), var(--secondary-dark))' }}
                    onClick={handleApply}
                    disabled={submitting}
                  >
                    {submitting ? 'Submitting...' : 'Submit Application'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
