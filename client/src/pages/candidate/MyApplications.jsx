import { useState, useEffect } from 'react'
import { getMyApplications } from '../../api'

export default function MyApplications() {
  const [apps,    setApps]    = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getMyApplications()
      .then(data => setApps(data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const shortlisted    = apps.filter(a => a.status === 'shortlisted').length
  const notShortlisted = apps.filter(a => a.status === 'not_shortlisted').length
  const pending        = apps.filter(a => a.status === 'pending').length

  return (
    <div>
      <div className="summary-pills" style={{ marginBottom: 20 }}>
        <span className="pill pill-success">✅ Shortlisted: {shortlisted}</span>
        <span className="pill pill-danger">❌ Not Shortlisted: {notShortlisted}</span>
        <span className="pill pill-pending">⏳ Pending: {pending}</span>
      </div>
      <div className="section-card">
        <div className="section-header"><h3>My Applications ({apps.length})</h3></div>
        {loading ? <p style={{ padding: 24, color: 'var(--text-light)' }}>Loading...</p> : (
          <table className="data-table">
            <thead>
              <tr><th>#</th><th>Job Title</th><th>Location</th><th>Date Applied</th><th>Deadline</th><th>AI Decision</th></tr>
            </thead>
            <tbody>
              {apps.map((a, i) => (
                <tr key={a.id}>
                  <td>{i + 1}</td>
                  <td>{a.job_title}</td>
                  <td>{a.location}</td>
                  <td>{a.created_at?.split('T')[0]}</td>
                  <td>{a.deadline?.split('T')[0]}</td>
                  <td>
                    {a.status === 'pending'
                      ? <span className="badge badge-pending">⏳ Awaiting deadline</span>
                      : a.status === 'shortlisted'
                        ? <span className="badge badge-success">✅ Shortlisted</span>
                        : <span className="badge badge-danger">❌ Not Shortlisted</span>
                    }
                  </td>
                </tr>
              ))}
              {apps.length === 0 && <tr><td colSpan={6} className="empty-row">No applications yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
