import { useState, useEffect } from 'react'
import { getJobs } from '../../api'
import { IconSearch } from '../../components/Icons'

export default function MyJobs() {
  const [jobs, setJobs] = useState([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getJobs()
      .then((data) => setJobs(data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const filtered = jobs.filter((j) => {
    const matchSearch = j.title.toLowerCase().includes(search.toLowerCase())
    const matchFilter = filter === 'all' || j.status === filter
    return matchSearch && matchFilter
  })

  return (
    <div>
      <header className="rc-page-header" style={{ marginBottom: 20 }}>
        <h1>Job listings</h1>
        <p>Overview of all roles you have published.</p>
      </header>

      <div className="toolbar">
        <div className="search-wrap">
          <IconSearch size={18} />
          <input
            className="search-input"
            placeholder="Search jobs"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="filter-select" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All</option>
          <option value="open">Open</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      <div className="section-card">
        <div className="section-header">
          <h3>My jobs ({filtered.length})</h3>
        </div>
        {loading ? (
          <p className="rc-loading">Loading jobs…</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Job title</th>
                <th>Location</th>
                <th>Deadline</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((j, i) => (
                <tr key={j.id}>
                  <td>{i + 1}</td>
                  <td style={{ fontWeight: 600 }}>{j.title}</td>
                  <td>{j.location || '—'}</td>
                  <td>{j.deadline?.split('T')[0]}</td>
                  <td>
                    <span className={`badge ${j.status === 'open' ? 'badge-success' : 'badge-inactive'}`}>
                      {j.status}
                    </span>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-row">
                    No jobs found.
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
