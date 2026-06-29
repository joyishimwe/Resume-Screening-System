import { useState, useEffect } from 'react'
import { getUsers, updateUser, toggleUserStatus, updateCandidate, toggleCandidateStatus } from '../../api'

const token = () => localStorage.getItem('irs_token')

async function deleteUser(id) {
  const res = await fetch(`/api/users/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token()}` },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || 'Failed to delete.')
  return data
}

export default function ManageUsers() {
  const [users,        setUsers]        = useState([])
  const [search,       setSearch]       = useState('')
  const [editUser,     setEditUser]     = useState(null)
  const [confirmUser,  setConfirmUser]  = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [loading,      setLoading]      = useState(true)

  useEffect(() => {
    getUsers()
      .then(data => setUsers(data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const filtered = users.filter(u => {
    const matchSearch = u.full_name.toLowerCase().includes(search.toLowerCase()) ||
                        u.email.toLowerCase().includes(search.toLowerCase())
    return u.role === 'recruiter' && matchSearch
  })

  const toggleStatus = async (u) => {
    const newStatus = !u.is_active
    try {
      if (u.role === 'candidate') {
        await toggleCandidateStatus(u.id, newStatus)
      } else {
        await toggleUserStatus(u.id, newStatus)
      }
      setUsers(users.map(x =>
        x.id === u.id && x.role === u.role ? { ...x, is_active: newStatus } : x
      ))
      setConfirmUser(null)
    } catch (err) {
      alert(err.message)
    }
  }

  const handleDelete = async () => {
    try {
      await deleteUser(deleteTarget.id)
      setUsers(users.filter(u => !(u.id === deleteTarget.id && u.role === deleteTarget.role)))
      setDeleteTarget(null)
    } catch (err) {
      alert(err.message)
    }
  }

  const saveEdit = async () => {
    try {
      if (editUser.role === 'candidate') {
        await updateCandidate(editUser.id, editUser)
      } else {
        await updateUser(editUser.id, editUser)
      }
      setUsers(users.map(u =>
        u.id === editUser.id && u.role === editUser.role ? { ...u, ...editUser } : u
      ))
      setEditUser(null)
    } catch (err) {
      alert(err.message)
    }
  }

  return (
    <div>
      <div className="toolbar">
        <input
          className="search-input"
          placeholder="Search by name or email..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      <div className="section-card">
        <div className="section-header">
          <h3>Recruiters ({filtered.length})</h3>
          <span className="badge badge-role-recruiter">Total: {filtered.length}</span>
        </div>

        {loading ? (
          <p style={{ padding: 24, color: 'var(--text-light)' }}>Loading users...</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th><th>Name</th><th>Email</th><th>Phone</th>
                <th>Role</th><th>Department</th><th>Status</th><th>Joined</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u, i) => (
                <tr key={`${u.role}-${u.id}`}>
                  <td>{i + 1}</td>
                  <td>{u.full_name}</td>
                  <td>{u.email}</td>
                  <td>{u.phone || '-'}</td>
                  <td><span className={`badge badge-role-${u.role}`}>{u.role}</span></td>
                  <td>{u.department || '-'}</td>
                  <td>
                    <span className={`badge ${u.is_active ? 'badge-success' : 'badge-inactive'}`}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>{u.created_at?.split('T')[0]}</td>
                  <td className="action-btns">
                    <button className="btn-edit" onClick={() => setEditUser({ ...u })}>Edit</button>
                    <button
                      className={u.is_active ? 'btn-deactivate' : 'btn-activate'}
                      onClick={() => setConfirmUser(u)}
                    >
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                    {/* Delete only shown for inactive recruiters */}
                    {!u.is_active && (
                      <button
                        onClick={() => setDeleteTarget(u)}
                        style={{
                          background: 'linear-gradient(135deg,#ef4444,#dc2626)',
                          color: '#fff', border: 'none', borderRadius: 8,
                          padding: '6px 14px', fontSize: 13, fontWeight: 700,
                          cursor: 'pointer', marginTop: 4,
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={9} className="empty-row">No users found.</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Confirm Deactivate / Activate Modal ── */}
      {confirmUser && (
        <div className="modal-overlay" onClick={() => setConfirmUser(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 420, textAlign: 'center' }}>
            <div style={{ fontSize: 48, marginBottom: 12, color: confirmUser.is_active ? '#ef4444' : '#10b981', fontWeight: 800 }}>
              {confirmUser.is_active ? '!' : '✓'}
            </div>
            <h3 className="modal-title" style={{ marginBottom: 10 }}>
              {confirmUser.is_active ? 'Deactivate Recruiter?' : 'Activate Recruiter?'}
            </h3>
            <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.65, marginBottom: 20 }}>
              {confirmUser.is_active
                ? <span>Are you sure you want to deactivate <strong>{confirmUser.full_name}</strong>? They will no longer be able to log in.</span>
                : <span>Are you sure you want to activate <strong>{confirmUser.full_name}</strong>? They will regain access to the system.</span>
              }
            </p>
            <div style={{ display: 'flex', gap: 14, justifyContent: 'center' }}>
              <button className="btn-cancel" style={{ minWidth: 100, fontSize: 15, fontWeight: 700 }} onClick={() => setConfirmUser(null)}>No</button>
              <button
                className="btn-submit"
                style={{
                  minWidth: 100, fontSize: 15, fontWeight: 700,
                  background: confirmUser.is_active ? 'linear-gradient(135deg,#ef4444,#dc2626)' : 'linear-gradient(135deg,#10b981,#059669)',
                  boxShadow: confirmUser.is_active ? '0 4px 12px rgba(239,68,68,0.3)' : '0 4px 12px rgba(16,185,129,0.3)',
                }}
                onClick={() => toggleStatus(confirmUser)}
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Confirm Delete Modal ── */}
      {deleteTarget && (
        <div className="modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 420, textAlign: 'center' }}>
            <div style={{ fontSize: 48, marginBottom: 12, color: '#dc2626', fontWeight: 800 }}>!</div>
            <h3 className="modal-title" style={{ marginBottom: 10, color: '#dc2626' }}>Delete Recruiter?</h3>
            <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.65, marginBottom: 20 }}>
              Are you sure you want to permanently delete <strong>{deleteTarget.full_name}</strong>?
              <br /><span style={{ color: '#dc2626', fontWeight: 600 }}>This action cannot be undone.</span>
            </p>
            <div style={{ display: 'flex', gap: 14, justifyContent: 'center' }}>
              <button className="btn-cancel" style={{ minWidth: 100, fontSize: 15, fontWeight: 700 }} onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button
                onClick={handleDelete}
                style={{
                  minWidth: 100, fontSize: 15, fontWeight: 700,
                  background: 'linear-gradient(135deg,#ef4444,#dc2626)',
                  color: '#fff', border: 'none', borderRadius: 10,
                  padding: '10px 24px', cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(239,68,68,0.3)',
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Modal ── */}
      {editUser && (
        <div className="modal-overlay" onClick={() => setEditUser(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">Edit Recruiter</h3>
            <div className="form-group">
              <label>Full Name</label>
              <input value={editUser.full_name} onChange={e => setEditUser({ ...editUser, full_name: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input value={editUser.email} onChange={e => setEditUser({ ...editUser, email: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Phone</label>
              <input value={editUser.phone || ''} onChange={e => setEditUser({ ...editUser, phone: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Department</label>
              <input value={editUser.department || ''} onChange={e => setEditUser({ ...editUser, department: e.target.value })} />
            </div>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setEditUser(null)}>Cancel</button>
              <button className="btn-submit" onClick={saveEdit}>Save Changes</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
