import { useState, useEffect } from 'react'
import { getJobs, updateJob, deleteJob } from '../../api'

async function runScreening(jobId) {
  const token = localStorage.getItem('irs_token')
  const res = await fetch(`/api/screening/run/${jobId}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Screening failed')
  return data
}

const JOB_TYPES = [
  { value: 'full_time',  label: 'Full Time' },
  { value: 'part_time',  label: 'Part Time' },
  { value: 'contract',   label: 'Contract' },
  { value: 'internship', label: 'Internship' },
]

export default function EditJobs() {
  const [jobs,    setJobs]    = useState([])
  const [loading, setLoading] = useState(true)
  const [editJob, setEditJob] = useState(null)   // job being edited
  const [saving,  setSaving]  = useState(false)
  const [success, setSuccess] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null) // job id to confirm delete

  useEffect(() => {
    getJobs()
      .then(data => setJobs(data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const openEdit = (job) => {
    setEditJob({
      ...job,
      deadline: job.deadline?.split('T')[0] ?? job.deadline,
    })
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await updateJob(editJob.id, editJob)
      setJobs(jobs.map(j => j.id === editJob.id ? { ...j, ...editJob } : j))
      setSuccess('Job updated successfully.')
      setEditJob(null)
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      alert(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    try {
      await deleteJob(id)
      setJobs(jobs.filter(j => j.id !== id))
      setConfirmDelete(null)
      setSuccess('Job deleted.')
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      alert(err.message)
    }
  }

  return (
    <div>
      {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>✅ {success}</div>}

      <div className="section-card">
        <div className="section-header"><h3>My Jobs ({jobs.length})</h3></div>
        {loading ? <p style={{ padding: 24, color: 'var(--text-light)' }}>Loading...</p> : (
          <table className="data-table">
            <thead>
              <tr><th>#</th><th>Title</th><th>Location</th><th>Deadline</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {jobs.map((j, i) => (
                <tr key={j.id}>
                  <td>{i + 1}</td>
                  <td>{j.title}</td>
                  <td>{j.location}</td>
                  <td>{j.deadline?.split('T')[0]}</td>
                  <td><span className={`badge ${j.status === 'open' ? 'badge-success' : 'badge-inactive'}`}>{j.status}</span></td>
                  <td className="action-btns">
                    <button className="btn-edit" onClick={() => openEdit(j)}>✏️ Edit</button>
                    <button
                      className="btn-edit"
                      style={{ background: '#e8f0fe', color: '#7c4dff' }}
                      onClick={async () => {
                        try {
                          const r = await runScreening(j.id)
                          alert(`✅ ${r.message}\nShortlisted: ${r.shortlisted ?? 0}  |  Rejected: ${r.rejected ?? 0}`)
                        } catch (err) {
                          alert(`❌ ${err.message}`)
                        }
                      }}
                    >
                      🤖 Screen
                    </button>
                    <button className="btn-deactivate" onClick={() => setConfirmDelete(j.id)}>🗑️ Delete</button>
                  </td>
                </tr>
              ))}
              {jobs.length === 0 && <tr><td colSpan={6} className="empty-row">No jobs posted yet.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      {/* Edit Modal */}
      {editJob && (
        <div className="modal-overlay" onClick={() => setEditJob(null)}>
          <div className="modal" style={{ maxWidth: 600, width: '95%' }} onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">Edit Job</h3>
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label>Job Title *</label>
                <input value={editJob.title} onChange={e => setEditJob({...editJob, title: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Description *</label>
                <textarea rows={3} value={editJob.description} onChange={e => setEditJob({...editJob, description: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Required Skills <span style={{ fontWeight: 400, fontSize: 12, color: '#9aa0a6' }}>(comma-separated)</span></label>
                <input value={editJob.required_skills} onChange={e => setEditJob({...editJob, required_skills: e.target.value})} />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Required Education</label>
                  <input value={editJob.required_education || ''} onChange={e => setEditJob({...editJob, required_education: e.target.value})} placeholder="e.g. Bachelor in IT" />
                </div>
                <div className="form-group">
                  <label>Experience (years)</label>
                  <input type="number" min="0" value={editJob.required_experience || 0} onChange={e => setEditJob({...editJob, required_experience: e.target.value})} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Location</label>
                  <input value={editJob.location || ''} onChange={e => setEditJob({...editJob, location: e.target.value})} />
                </div>
                <div className="form-group">
                  <label>Job Type</label>
                  <select value={editJob.job_type} onChange={e => setEditJob({...editJob, job_type: e.target.value})}>
                    {JOB_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Application Deadline *</label>
                  <input type="date" value={editJob.deadline} onChange={e => setEditJob({...editJob, deadline: e.target.value})} />
                </div>
                <div className="form-group">
                  <label>Status</label>
                  <select value={editJob.status} onChange={e => setEditJob({...editJob, status: e.target.value})}>
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setEditJob(null)}>Cancel</button>
                <button type="submit" className="btn-submit" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {confirmDelete && (
        <div className="modal-overlay" onClick={() => setConfirmDelete(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">Delete Job</h3>
            <p style={{ fontSize: 14, color: '#5f6368', marginBottom: 20 }}>
              Are you sure you want to delete this job? This will also remove all associated applications. This action cannot be undone.
            </p>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button className="btn-submit" style={{ background: 'var(--danger)' }} onClick={() => handleDelete(confirmDelete)}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
