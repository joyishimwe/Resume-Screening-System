import { useState, useEffect } from 'react'
import { getUsers, getJobs, getApplications } from '../../api'

export default function DashboardHome() {
  const [stats,   setStats]   = useState({ totalJobs: 0, totalCandidates: 0, totalRecruiters: 0, shortlisted: 0 })
  const [users,   setUsers]   = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([getUsers(), getJobs(), getApplications()])
      .then(([u, j, a]) => {
        setUsers(u.slice(0, 5))
        setStats({
          totalJobs:       j.length,
          totalCandidates: u.filter(x => x.role === 'candidate').length,
          totalRecruiters: u.filter(x => x.role === 'recruiter').length,
          shortlisted:     a.filter(x => x.status === 'shortlisted').length,
        })
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const statCards = [
    { label: 'Total Jobs',       value: stats.totalJobs,       icon: '💼', color: '#1a73e8' },
    { label: 'Total Candidates', value: stats.totalCandidates, icon: '👤', color: '#34a853' },
    { label: 'Recruiters',       value: stats.totalRecruiters, icon: '🧑‍💼', color: '#9c27b0' },
    { label: 'Shortlisted',      value: stats.shortlisted,     icon: '✅', color: '#fbbc04' },
  ]

  return (
    <>
      <p className="welcome-text">Welcome back, Admin. Here is the system overview.</p>
      <div className="stats-grid">
        {statCards.map(s => (
          <div className="stat-card" key={s.label}>
            <div className="stat-icon" style={{ background: s.color + '20', color: s.color }}>{s.icon}</div>
            <div className="stat-info"><span className="stat-value">{s.value}</span><span className="stat-label">{s.label}</span></div>
          </div>
        ))}
      </div>
      <div className="section-card">
        <div className="section-header"><h3>Recently Added Users</h3></div>
        {loading ? <p style={{ padding: 24, color: '#9aa0a6' }}>Loading...</p> : (
          <table className="data-table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr></thead>
            <tbody>
              {users.map((u, i) => (
                <tr key={i}>
                  <td>{u.full_name}</td>
                  <td>{u.email}</td>
                  <td><span className={`badge badge-role-${u.role}`}>{u.role}</span></td>
                  <td><span className={`badge ${u.is_active ? 'badge-success' : 'badge-inactive'}`}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan={4} className="empty-row">No users yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
