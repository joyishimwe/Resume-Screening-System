import { useState, useEffect } from 'react'
import { getJobs, getApplications } from '../../api'

export default function RecruiterDashboard() {
  const stored = JSON.parse(localStorage.getItem('irs_user') || '{}')
  const [jobs,    setJobs]    = useState([])
  const [apps,    setApps]    = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([getJobs(), getApplications()])
      .then(([j, a]) => { setJobs(j); setApps(a) })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const stats = [
    { label: 'Jobs Posted',      value: jobs.length,                                    icon: '💼', color: '#1a73e8' },
    { label: 'Total Applicants', value: apps.length,                                    icon: '👤', color: '#34a853' },
    { label: 'Shortlisted',      value: apps.filter(a => a.status === 'shortlisted').length, icon: '✅', color: '#fbbc04' },
    { label: 'Not Shortlisted',  value: apps.filter(a => a.status === 'not_shortlisted').length, icon: '❌', color: '#ea4335' },
  ]

  return (
    <>
      <p className="welcome-text">Welcome, {stored.name || 'Recruiter'}. The AI model screens applicants automatically after each job deadline.</p>
      <div className="stats-grid">
        {stats.map(s => (
          <div className="stat-card" key={s.label}>
            <div className="stat-icon" style={{ background: s.color + '20', color: s.color }}>{s.icon}</div>
            <div className="stat-info"><span className="stat-value">{s.value}</span><span className="stat-label">{s.label}</span></div>
          </div>
        ))}
      </div>
      <div className="section-card">
        <div className="section-header"><h3>My Recent Jobs</h3></div>
        {loading ? <p style={{ padding: 24, color: '#9aa0a6' }}>Loading...</p> : (
          <table className="data-table">
            <thead><tr><th>Job Title</th><th>Deadline</th><th>Applicants</th><th>Status</th></tr></thead>
            <tbody>
              {jobs.slice(0, 5).map(j => (
                <tr key={j.id}>
                  <td>{j.title}</td>
                  <td>{j.deadline?.split('T')[0]}</td>
                  <td>{apps.filter(a => a.job_id === j.id).length}</td>
                  <td><span className={`badge ${j.status === 'open' ? 'badge-success' : 'badge-inactive'}`}>{j.status}</span></td>
                </tr>
              ))}
              {jobs.length === 0 && <tr><td colSpan={4} className="empty-row">No jobs posted yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
