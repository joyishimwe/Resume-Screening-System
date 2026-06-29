import { useState, useEffect } from 'react'
import { getJobs, updateJob, deleteJob } from '../../api'
import { IconSearch, IconEdit, IconTrash } from '../../components/Icons'

const JOB_TYPES = [
  { value: 'full_time', label: 'Full time' },
  { value: 'part_time', label: 'Part time' },
  { value: 'contract', label: 'Contract' },
  { value: 'internship', label: 'Internship' },
]

const isDeadlinePassed = (deadline) => {
  if (!deadline) return false
  return new Date(deadline) < new Date()
}

const toDatetimeLocal = (deadline) => {
  if (!deadline) return ''
  const d = new Date(deadline)
  if (Number.isNaN(d.getTime())) return String(deadline).slice(0, 16)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const effectiveStatus = (job) => {
  if (isDeadlinePassed(job.deadline)) return 'closed'
  return job.status === 'closed' ? 'closed' : 'open'
}

export default function EditJobs() {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [editJob, setEditJob] = useState(null)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    getJobs()
      .then((data) => setJobs(data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    jobs.forEach(async (j) => {
      if (j.status === 'open' && isDeadlinePassed(j.deadline)) {
        try {
          await updateJob(j.id, { ...j, status: 'closed' })
          setJobs((prev) => prev.map((p) => (p.id === j.id ? { ...p, status: 'closed' } : p)))
        } catch {
          /* ignore */
        }
      }
    })
  }, [jobs.length])

  const openEdit = (job) =>
    setEditJob({ ...job, deadline: toDatetimeLocal(job.deadline) })

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const now = new Date()
      now.setHours(0, 0, 0, 0)
      const deadlineDate = new Date(editJob.deadline)
      const autoStatus = deadlineDate >= now ? 'open' : 'closed'
      const jobToSave = { ...editJob, status: autoStatus }

      const res = await updateJob(editJob.id, jobToSave)
      const updatedStatus = res?.status || autoStatus
      setJobs(jobs.map((j) => (j.id === editJob.id ? { ...j, ...jobToSave, status: updatedStatus } : j)))
      setSuccess(`Job updated. Status: ${updatedStatus === 'open' ? 'Open' : 'Closed'}`)
      setEditJob(null)
      setTimeout(() => setSuccess(''), 4000)
    } catch (err) {
      alert(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    try {
      await deleteJob(id)
      setJobs(jobs.filter((j) => j.id !== id))
      setConfirmDelete(null)
      setSuccess('Job deleted.')
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      alert(err.message)
    }
  }

  const filtered = jobs.filter((j) => {
    const status = effectiveStatus(j)
    const matchFilter = filter === 'all' || status === filter
    const matchSearch =
      !search ||
      j.title.toLowerCase().includes(search.toLowerCase()) ||
      j.location?.toLowerCase().includes(search.toLowerCase())
    return matchFilter && matchSearch
  })

  const openCount = jobs.filter((j) => effectiveStatus(j) === 'open').length
  const closedCount = jobs.filter((j) => effectiveStatus(j) === 'closed').length

  return (
    <div>
      <header className="rc-page-header" style={{ marginBottom: 20 }}>
        <h1>Posted jobs</h1>
        <p>Edit listings, update deadlines, or remove roles that are no longer active.</p>
      </header>

      {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>{success}</div>}

      <div className="rc-pills">
        <span className="pill pill-success">Open: {openCount}</span>
        <span className="pill pill-danger">Closed: {closedCount}</span>
        <span className="pill pill-neutral">Total: {jobs.length}</span>
      </div>

      <div className="toolbar">
        <div className="search-wrap">
          <IconSearch size={18} />
          <input
            className="search-input"
            placeholder="Search by title or location"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="filter-select" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All jobs</option>
          <option value="open">Open only</option>
          <option value="closed">Closed only</option>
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
                <th>Title</th>
                <th>Location</th>
                <th>Deadline</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((j, i) => {
                const status = effectiveStatus(j)
                const passed = isDeadlinePassed(j.deadline)
                const daysLeft = Math.ceil((new Date(j.deadline) - new Date()) / 86400000)
                return (
                  <tr key={j.id} style={{ opacity: status === 'closed' ? 0.75 : 1 }}>
                    <td>{i + 1}</td>
                    <td style={{ fontWeight: 600 }}>{j.title}</td>
                    <td>{j.location || '—'}</td>
                    <td>
                      <span
                        style={{
                          color: passed ? 'var(--rc-danger)' : daysLeft <= 3 ? 'var(--rc-warning)' : 'inherit',
                        }}
                      >
                        {j.deadline?.split('T')[0]}
                        {passed && (
                          <span className="badge badge-danger" style={{ marginLeft: 8 }}>
                            Passed
                          </span>
                        )}
                        {!passed && daysLeft <= 3 && daysLeft > 0 && (
                          <span className="badge badge-pending" style={{ marginLeft: 8 }}>
                            {daysLeft}d left
                          </span>
                        )}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${status === 'open' ? 'badge-success' : 'badge-inactive'}`}>
                        {status}
                      </span>
                    </td>
                    <td className="action-btns">
                      <button type="button" className="btn-edit" onClick={() => openEdit(j)}>
                        <IconEdit size={16} />
                        Edit
                      </button>
                      <button type="button" className="btn-deactivate" onClick={() => setConfirmDelete(j.id)}>
                        <IconTrash size={16} />
                        Delete
                      </button>
                    </td>
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-row">
                    No jobs found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {editJob && (
        <div className="modal-overlay" onClick={() => setEditJob(null)}>
          <div className="modal" style={{ maxWidth: 600, width: '95%' }} onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">Edit job</h3>
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label>Job title *</label>
                <input value={editJob.title} onChange={(e) => setEditJob({ ...editJob, title: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Description *</label>
                <textarea
                  rows={3}
                  value={editJob.description}
                  onChange={(e) => setEditJob({ ...editJob, description: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>
                  Required skills <span className="hint">(comma-separated)</span>
                </label>
                <input
                  value={editJob.required_skills}
                  onChange={(e) => setEditJob({ ...editJob, required_skills: e.target.value })}
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Required education</label>
                  <input
                    value={editJob.required_education || ''}
                    onChange={(e) => setEditJob({ ...editJob, required_education: e.target.value })}
                    placeholder="e.g. Bachelor in IT"
                  />
                </div>
                <div className="form-group">
                  <label>Field of study</label>
                  <input
                    value={editJob.required_field_of_study || ''}
                    onChange={(e) => setEditJob({ ...editJob, required_field_of_study: e.target.value })}
                    placeholder="e.g. Computer Science"
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Experience (years)</label>
                  <input
                    type="number"
                    min="0"
                    value={editJob.required_experience || 0}
                    onChange={(e) => setEditJob({ ...editJob, required_experience: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Location</label>
                  <input
                    value={editJob.location || ''}
                    onChange={(e) => setEditJob({ ...editJob, location: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Job type</label>
                  <select
                    value={editJob.job_type}
                    onChange={(e) => setEditJob({ ...editJob, job_type: e.target.value })}
                  >
                    {JOB_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Application deadline *</label>
                  <input
                    type="datetime-local"
                    value={editJob.deadline}
                    onChange={(e) => setEditJob({ ...editJob, deadline: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Status</label>
                  <select
                    value={editJob.status}
                    onChange={(e) => setEditJob({ ...editJob, status: e.target.value })}
                  >
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setEditJob(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn-submit" disabled={saving}>
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="modal-overlay" onClick={() => setConfirmDelete(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">Delete job</h3>
            <p style={{ fontSize: 14, color: 'var(--rc-text-muted)', marginBottom: 20, lineHeight: 1.5 }}>
              Are you sure you want to delete this job? All associated applications will be removed. This cannot be
              undone.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn-cancel" onClick={() => setConfirmDelete(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-submit"
                style={{ background: 'var(--rc-danger)' }}
                onClick={() => handleDelete(confirmDelete)}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
