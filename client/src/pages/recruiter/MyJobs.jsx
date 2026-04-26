import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getJobs } from '../../api'

export default function MyJobs() {
  const navigate = useNavigate()
  const [jobs,    setJobs]    = useState([])
  const [search,  setSearch]  = useState('')
  const [filter,  setFilter]  = useState('all')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getJobs()
      .then(data => setJobs(data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const filtered = jobs.filter(j => {
    const matchSearch = j.title.toLowerCase().includes(search.toLowerCase())
    const matchFilter = filter === 'all' || j.status === filter
    return matchSearch && matchFilter
  })

  return (
    <div>
      <div className="toolbar">
        <input className="search-input" placeholder="Search jobs..." value={search} onChange={e => setSearch(e.target.value)} />
        <select className="filter-select" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="all">All</option>
          <option value="open">Open</option>
          <option value="closed">Closed</option>
        </select>
      </div>
      <div className="section-card">
        <div className="section-header"><h3>My Jobs ({filtered.length})</h3></div>
        {loading ? <p style={{ padding: 24, color: 'var(--text-light)' }}>Loading...</p> : (
          <table className="data-table">
            <thead>
              <tr><th>#</th><th>Job Title</th><th>Location</th><th>Deadline</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {filtered.map((j, i) => (
                <tr key={j.id}>
                  <td>{i + 1}</td>
                  <td>{j.title}</td>
                  <td>{j.location}</td>
                  <td>{j.deadline?.split('T')[0]}</td>
                  <td><span className={`badge ${j.status === 'open' ? 'badge-success' : 'badge-inactive'}`}>{j.status}</span></td>
                  <td><button className="btn-edit" onClick={() => navigate(`/recruiter/applicants?job=${j.id}`)}>👁️ View</button></td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={6} className="empty-row">No jobs found.</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
