import { useState, useEffect } from 'react'
import { getApplications, getJobs, getMLStatus } from '../../api'
import './AIResults.css'

const ROLE_COLORS = {
  'Software Engineer': '#7c4dff',
  'Data Scientist':    '#1a73e8',
  'Web Developer':     '#34a853',
}

export default function AIResults() {
  const [apps,    setApps]    = useState([])
  const [jobs,    setJobs]    = useState([])
  const [mlMeta,  setMlMeta]  = useState(null)
  const [loading, setLoading] = useState(true)
  const [filter,  setFilter]  = useState('all')
  const [sort,    setSort]    = useState('score')

  useEffect(() => {
    Promise.all([getApplications(), getJobs(), getMLStatus().catch(() => null)])
      .then(([a, j, ml]) => { setApps(a); setJobs(j); setMlMeta(ml) })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  // Only screened applications
  const screened = apps.filter(a => a.status !== 'pending')

  const filtered = screened
    .filter(a => filter === 'all' || a.job_title === filter)
    .sort((a, b) => {
      if (sort === 'score')      return (b.match_confidence || 0) - (a.match_confidence || 0)
      if (sort === 'experience') return (b.extracted_experience || 0) - (a.extracted_experience || 0)
      if (sort === 'name')       return a.full_name.localeCompare(b.full_name)
      return 0
    })

  const shortlisted    = screened.filter(a => a.status === 'shortlisted').length
  const notShortlisted = screened.filter(a => a.status === 'not_shortlisted').length
  const accuracy       = screened.length > 0 ? Math.round((shortlisted / screened.length) * 100) : 0

  const uniqueRoles = [...new Set(screened.map(a => a.job_title).filter(Boolean))]

  return (
    <div className="air-wrapper">
      {/* Hero banner */}
      <div className="air-hero">
        <div className="air-hero-left">
          <div className="air-model-badge">
            <span className="air-model-dot" />
            Random Forest · {mlMeta ? `${mlMeta.accuracy}% accuracy` : '84.3% accuracy'}
          </div>
          <h1 className="air-hero-title">AI-Powered Candidate Screening</h1>
          <p className="air-hero-sub">Ranked candidates, scored by the model</p>
          <p className="air-hero-desc">
            Each candidate is evaluated against job roles using a trained Random Forest classifier.
            Scores reflect the model's probability estimate for each role.
          </p>
        </div>

        {/* Stats */}
        <div className="air-stats">
          <div className="air-stat">
            <span className="air-stat-val">{screened.length}</span>
            <span className="air-stat-label">Screened</span>
          </div>
          <div className="air-stat">
            <span className="air-stat-val" style={{ color: '#6ee7b7' }}>{shortlisted}</span>
            <span className="air-stat-label">Shortlisted</span>
          </div>
          <div className="air-stat">
            <span className="air-stat-val" style={{ color: '#fca5a5' }}>{notShortlisted}</span>
            <span className="air-stat-label">Not Shortlisted</span>
          </div>
          <div className="air-stat">
            <span className="air-stat-val" style={{ color: '#fcd34d' }}>{apps.filter(a => a.status === 'pending').length}</span>
            <span className="air-stat-label">Pending</span>
          </div>
        </div>
      </div>

      {/* Pending notice */}
      {apps.filter(a => a.status === 'pending').length > 0 && (
        <div className="ai-notice" style={{ margin: '0 0 20px' }}>
          <strong>{apps.filter(a => a.status === 'pending').length} application{apps.filter(a => a.status === 'pending').length !== 1 ? 's' : ''}</strong> are still pending — the model will screen them automatically after each job's deadline passes.
          You can also trigger screening manually from <strong>Edit Jobs → Auto-screen</strong>.
        </div>
      )}

      {/* Filters */}
      <div className="air-toolbar">
        <div className="air-filters">
          <button className={`air-filter-btn ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>All roles</button>
          {uniqueRoles.map(r => (
            <button key={r} className={`air-filter-btn ${filter === r ? 'active' : ''}`} onClick={() => setFilter(r)}>{r}</button>
          ))}
          {uniqueRoles.length === 0 && ['Data Scientist','Software Engineer','Web Developer'].map(r => (
            <button key={r} className={`air-filter-btn ${filter === r ? 'active' : ''}`} onClick={() => setFilter(r)}>{r}</button>
          ))}
        </div>
        <select className="air-sort" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="score">Sort by match score</option>
          <option value="experience">Sort by experience</option>
          <option value="name">Sort by name</option>
        </select>
      </div>

      {/* Candidate cards */}
      {loading ? (
        <div className="air-empty">Loading screening results...</div>
      ) : filtered.length === 0 ? (
        <div className="air-empty">
          No screened candidates yet. Results appear here after job deadlines pass and the AI model runs.
        </div>
      ) : (
        <div className="air-grid">
          {filtered.map((a, i) => {
            const score = a.match_confidence ?? a.match_score ?? 0
            const color = ROLE_COLORS[a.job_title] || '#7c4dff'
            const skills = a.matched_skills ? a.matched_skills.split(',').map(s => s.trim()) : []
            return (
              <div className="air-card" key={a.id}>
                <div className="air-card-rank">#{i + 1}</div>
                <div className="air-card-header">
                  <div className="air-card-avatar" style={{ background: color }}>
                    {a.full_name?.[0]?.toUpperCase() || '?'}
                  </div>
                  <div>
                    <div className="air-card-name">{a.full_name}</div>
                    <div className="air-card-email">{a.email}</div>
                  </div>
                  <span className={`air-card-status ${a.status === 'shortlisted' ? 'ok' : 'no'}`}>
                    {a.status === 'shortlisted' ? '✅ Shortlisted' : '❌ Not Shortlisted'}
                  </span>
                </div>

                <div className="air-card-role" style={{ color }}>
                  {a.job_title}
                </div>

                {/* Score bar */}
                <div className="air-score-row">
                  <span className="air-score-label">Match Score</span>
                  <span className="air-score-val" style={{ color }}>{score}%</span>
                </div>
                <div className="air-bar-bg">
                  <div className="air-bar-fill" style={{ width: `${score}%`, background: color }} />
                </div>

                {/* Skills */}
                {skills.length > 0 && (
                  <div className="air-skills">
                    {skills.slice(0, 5).map(s => (
                      <span key={s} className="air-skill" style={{ borderColor: color, color }}>{s}</span>
                    ))}
                  </div>
                )}

                <div className="air-card-meta">
                  <span>📅 Applied: {a.created_at?.split('T')[0]}</span>
                  {a.extracted_experience > 0 && <span>💼 {a.extracted_experience} yrs exp</span>}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Footer */}
      <div className="air-footer">
        AI-Powered Resume Screening System · Capstone Project · ISHIMWE Josiane · ICT Dept · 2026
      </div>
    </div>
  )
}
