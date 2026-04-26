import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getApplications, getJobs } from '../../api'

export default function Applicants() {
  const [searchParams]  = useSearchParams()
  const [apps,    setApps]    = useState([])
  const [jobs,    setJobs]    = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedJob,   setSelectedJob]   = useState(searchParams.get('job') || 'all')
  const [filterStatus,  setFilterStatus]  = useState('all')
  const [search,        setSearch]        = useState('')

  useEffect(() => {
    Promise.all([getApplications(), getJobs()])
      .then(([a, j]) => { setApps(a); setJobs(j) })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const filtered = apps.filter(a => {
    const matchJob    = selectedJob === 'all' || String(a.job_id) === String(selectedJob)
    const matchStatus = filterStatus === 'all' || a.status === filterStatus
    const matchSearch = a.full_name?.toLowerCase().includes(search.toLowerCase()) || a.email?.toLowerCase().includes(search.toLowerCase())
    return matchJob && matchStatus && matchSearch
  })

  const shortlisted    = filtered.filter(a => a.status === 'shortlisted').length
  const notShortlisted = filtered.filter(a => a.status === 'not_shortlisted').length
  const pending        = filtered.filter(a => a.status === 'pending').length

  return (
    <div>
      <div className="ai-notice" style={{ marginBottom: 20 }}>
        🤖 Shortlisting is done automatically by the AI model after each job deadline. You can only view results here.
      </div>
      <div className="summary-pills">
        <span className="pill pill-success">✅ Shortlisted: {shortlisted}</span>
        <span className="pill pill-danger">❌ Not Shortlisted: {notShortlisted}</span>
        <span className="pill pill-pending">⏳ Pending: {pending}</span>
      </div>
      <div className="toolbar">
        <input className="search-input" placeholder="Search by name or email..." value={search} onChange={e => setSearch(e.target.value)} />
        <select className="filter-select" value={selectedJob} onChange={e => setSelectedJob(e.target.value)}>
          <option value="all">All Jobs</option>
          {jobs.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}
        </select>
        <select className="filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="not_shortlisted">Not Shortlisted</option>
          <option value="pending">Pending</option>
        </select>
      </div>
      <div className="section-card">
        <div className="section-header"><h3>Applicants ({filtered.length})</h3></div>
        {loading ? <p style={{ padding: 24, color: 'var(--text-light)' }}>Loading...</p> : (
          <table className="data-table">
            <thead>
              <tr><th>#</th><th>Name</th><th>Email</th><th>Phone</th><th>Job Applied</th><th>Date Applied</th><th>AI Decision</th></tr>
            </thead>
            <tbody>
              {filtered.map((a, i) => (
                <tr key={a.id}>
                  <td>{i + 1}</td>
                  <td>{a.full_name}</td>
                  <td>{a.email}</td>
                  <td>{a.phone}</td>
                  <td>{a.job_title}</td>
                  <td>{a.created_at?.split('T')[0]}</td>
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
              {filtered.length === 0 && <tr><td colSpan={7} className="empty-row">No applicants found.</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
