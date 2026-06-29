import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getApplications, getJobs } from '../../api'
import { IconSearch } from '../../components/Icons'

export default function Applicants() {
  const [searchParams] = useSearchParams()
  const [apps, setApps] = useState([])
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedJob, setSelectedJob] = useState(searchParams.get('job') || 'all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    Promise.all([getApplications(), getJobs()])
      .then(([a, j]) => {
        setApps(a)
        setJobs(j)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const filtered = apps.filter((a) => {
    const matchJob = selectedJob === 'all' || String(a.job_id) === String(selectedJob)
    const matchStatus = filterStatus === 'all' || a.status === filterStatus
    const matchSearch =
      a.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      a.email?.toLowerCase().includes(search.toLowerCase())
    return matchJob && matchStatus && matchSearch
  })

  const shortlisted = filtered.filter((a) => a.status === 'shortlisted').length
  const notShortlisted = filtered.filter((a) => a.status === 'not_shortlisted').length
  const pending = filtered.filter((a) => a.status === 'pending').length

  const statusBadge = (status) => {
    if (status === 'pending') return <span className="badge badge-pending">Pending</span>
    if (status === 'shortlisted') return <span className="badge badge-success">Shortlisted</span>
    return <span className="badge badge-danger">Not shortlisted</span>
  }

  return (
    <div>
      <header className="rc-page-header" style={{ marginBottom: 20 }}>
        <h1>Applicants</h1>
        <p>Review everyone who applied to your postings and their screening status.</p>
      </header>

      <div className="summary-pills">
        <span className="pill pill-success">Shortlisted: {shortlisted}</span>
        <span className="pill pill-danger">Not shortlisted: {notShortlisted}</span>
        <span className="pill pill-pending">Pending: {pending}</span>
      </div>

      <div className="toolbar">
        <div className="search-wrap">
          <IconSearch size={18} />
          <input
            className="search-input"
            placeholder="Search by name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="filter-select" value={selectedJob} onChange={(e) => setSelectedJob(e.target.value)}>
          <option value="all">All jobs</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
            </option>
          ))}
        </select>
        <select className="filter-select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="not_shortlisted">Not shortlisted</option>
          <option value="pending">Pending</option>
        </select>
        {search && (
          <button type="button" className="btn-cancel" onClick={() => setSearch('')}>
            Clear
          </button>
        )}
      </div>

      <div className="section-card">
        <div className="section-header">
          <h3>Applicants ({filtered.length})</h3>
          {search && (
            <span style={{ fontSize: 13, color: 'var(--rc-text-muted)', fontWeight: 500 }}>
              Results for: <strong>&quot;{search}&quot;</strong>
            </span>
          )}
        </div>
        {loading ? (
          <p className="rc-loading">Loading applicants…</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Job applied</th>
                <th>Date applied</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a, i) => (
                <tr key={a.id}>
                  <td>{i + 1}</td>
                  <td style={{ fontWeight: 600 }}>{a.full_name}</td>
                  <td>{a.email}</td>
                  <td>{a.phone}</td>
                  <td>{a.job_title}</td>
                  <td>{a.created_at?.split('T')[0]}</td>
                  <td>{statusBadge(a.status)}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-row">
                    {search ? `No applicants found matching "${search}"` : 'No applicants found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
