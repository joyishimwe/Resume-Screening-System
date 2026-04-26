import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getMatchingJobs, getCandidateStats, getResumeStatus, applyForJob, getCompletenessScore } from '../../api'

function Countdown({ deadline }) {
  const calc = () => {
    const diff = new Date(deadline) - new Date()
    if (diff <= 0) return { d: 0, h: 0, m: 0, s: 0 }
    return {
      d: Math.floor(diff / 86400000),
      h: Math.floor((diff % 86400000) / 3600000),
      m: Math.floor((diff % 3600000) / 60000),
      s: Math.floor((diff % 60000) / 1000),
    }
  }
  const [time, setTime] = useState(calc())
  useEffect(() => {
    const t = setInterval(() => setTime(calc()), 1000)
    return () => clearInterval(t)
  }, [deadline])
  return (
    <div className="ca-countdown">
      {[['d','Days'],['h','Hours'],['m','Mins'],['s','Seconds']].map(([k,l]) => (
        <div className="ca-count-box" key={k}>
          <span className="ca-count-num">{String(time[k]).padStart(2,'0')}</span>
          <span className="ca-count-label">{l}</span>
        </div>
      ))}
    </div>
  )
}

function ProfileStatus({ completeness }) {
  const { score = 0, items = {} } = completeness || {}
  const displayItems = [
    { label: 'Identity',   done: !!items.full_name },
    { label: 'Education',  done: !!items.education },
    { label: 'Skills',     done: !!items.skills },
    { label: 'Upload CV',  done: !!items.resume_path },
    { label: 'Experience', done: !!items.experience },
  ]

  return (
    <div className="ca-profile-card">
      <div className="ca-profile-card-title">Profile Status</div>
      <p className="ca-profile-required">* is required</p>
      <div className="ca-profile-body">
        <div className="ca-profile-items">
          {displayItems.map(item => (
            <div className="ca-profile-item" key={item.label}>
              <span className={item.done ? 'check' : 'cross'}>{item.done ? '✅' : '○'}</span>
              {item.label}{item.label !== 'Experience' && item.label !== 'Skills' ? '*' : ''}
            </div>
          ))}
        </div>
        <div className="ca-progress-wrap">
          <svg width="64" height="64" className="ca-progress-ring">
            <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="6" />
            <circle cx="32" cy="32" r="26" fill="none" stroke="#fff" strokeWidth="6"
              strokeDasharray={`${2 * Math.PI * 26}`}
              strokeDashoffset={`${2 * Math.PI * 26 * (1 - score / 100)}`}
              strokeLinecap="round"
            />
          </svg>
          <span className="ca-progress-text" style={{ position:'absolute' }}>{score}%</span>
        </div>
      </div>
    </div>
  )
}

export default function CandidateDashboard() {
  const navigate = useNavigate()
  const [jobs,         setJobs]         = useState([])
  const [stats,        setStats]        = useState({ total: 0, shortlisted: 0 })
  const [resumeStatus, setResumeStatus] = useState(null)
  const [completeness, setCompleteness] = useState(null)
  const [loading,      setLoading]      = useState(true)
  const [search,       setSearch]       = useState('')
  const [applied,      setApplied]      = useState([])
  const [applying,     setApplying]     = useState(null)

  useEffect(() => {
    Promise.all([getMatchingJobs(), getCandidateStats(), getResumeStatus(), getCompletenessScore()])
      .then(([j, s, r, c]) => { setJobs(j); setStats(s); setResumeStatus(r); setCompleteness(c) })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const filtered = jobs.filter(j => j.title.toLowerCase().includes(search.toLowerCase()))

  const handleApply = async (job) => {
    if (!resumeStatus?.has_resume) {
      if (window.confirm('You need to upload your CV before applying. Go to My CV page?')) navigate('/candidate/profile')
      return
    }
    setApplying(job.id)
    try {
      await applyForJob(job.id)
      setApplied(prev => [...prev, job.id])
    } catch (err) {
      alert(err.message)
    } finally {
      setApplying(null)
    }
  }

  return (
    <div className="ca-body">
      {/* Left — job listings */}
      <div>
        <div className="ca-panel">
          <div className="ca-panel-header">
            <span className="ca-panel-title">
              New Job Advertisements ({filtered.length})
            </span>
            <div className="ca-search">
              <span>🔍</span>
              <input
                placeholder="Search..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <div className="ca-empty">Loading matching jobs...</div>
          ) : filtered.length === 0 ? (
            <div className="ca-empty">
              {search ? 'No jobs match your search.' : 'No matching jobs found based on your profile.'}
            </div>
          ) : (
            filtered.map(job => {
              const isApplied = applied.includes(job.id)
              const skills = job.required_skills ? job.required_skills.split(',').map(s => s.trim()) : []
              const postedDate = job.created_at ? job.created_at.split('T')[0] : ''
              const deadlineDate = job.deadline ? job.deadline.split('T')[0] : ''
              return (
                <div className="ca-job-card" key={job.id}>
                  <div className="ca-job-top">
                    <span className="ca-job-title" onClick={() => navigate('/candidate/jobs')}>
                      {job.title}
                    </span>
                    <button
                      className={`ca-apply-btn ${isApplied ? 'applied' : ''}`}
                      onClick={() => !isApplied && handleApply(job)}
                      disabled={isApplied || applying === job.id}
                    >
                      {isApplied ? '✓ APPLIED' : applying === job.id ? '...' : 'APPLY'}
                    </button>
                  </div>
                  <div className="ca-job-org">{job.location}</div>
                  <div className="ca-job-meta">
                    <span className="ca-job-level">
                      Education: <span>{job.required_education}</span>
                    </span>
                    <span className="ca-job-level">
                      Exp: <span>{job.required_experience}+ yrs</span>
                    </span>
                    <span className="ca-job-type-badge">{job.job_type?.replace('_', ' ')}</span>
                    <span className="ca-job-match">{job.matchScore}% match</span>
                  </div>
                  <div className="ca-job-meta" style={{ marginBottom: 4 }}>
                    {skills.slice(0, 5).map(s => (
                      <span key={s} style={{ fontSize: 11, background: '#f0f2f5', borderRadius: 4, padding: '2px 6px', color: '#5f6368' }}>{s}</span>
                    ))}
                  </div>
                  <div className="ca-job-dates">
                    <span>📅 Posted: {postedDate}</span>
                    <span>⏰ Deadline: {deadlineDate}</span>
                  </div>
                  <Countdown deadline={job.deadline} />
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Right — sidebar */}
      <div className="ca-sidebar">
        <ProfileStatus completeness={completeness} />

        {/* CV card */}
        <div className="ca-cv-card">
          <div className="ca-cv-card-title">My CV / Resume</div>
          <div className={`ca-cv-status ${resumeStatus?.has_resume ? 'ok' : 'missing'}`}>
            <span>{resumeStatus?.has_resume ? '✅' : '❌'}</span>
            <span>{resumeStatus?.has_resume ? 'CV uploaded' : 'No CV uploaded yet'}</span>
          </div>
          <button className="ca-cv-upload-btn" onClick={() => navigate('/candidate/profile')}>
            {resumeStatus?.has_resume ? '📄 Update CV' : '📤 Upload CV'}
          </button>
        </div>

        {/* Stats card */}
        <div className="ca-cv-card">
          <div className="ca-cv-card-title">My Applications</div>
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ flex: 1, textAlign: 'center', background: '#e8f0fe', borderRadius: 8, padding: '12px 8px' }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#1a73e8' }}>{stats.total}</div>
              <div style={{ fontSize: 11, color: '#5f6368' }}>Total</div>
            </div>
            <div style={{ flex: 1, textAlign: 'center', background: '#e6f4ea', borderRadius: 8, padding: '12px 8px' }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#34a853' }}>{stats.shortlisted}</div>
              <div style={{ fontSize: 11, color: '#5f6368' }}>Shortlisted</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
