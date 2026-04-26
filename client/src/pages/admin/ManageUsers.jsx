import { useState, useEffect } from 'react'
import { getUsers, updateUser, toggleUserStatus, updateCandidate, toggleCandidateStatus } from '../../api'

export default function ManageUsers() {
  const [users,      setUsers]      = useState([])
  const [search,     setSearch]     = useState('')
  const [filterRole, setFilterRole] = useState('all')
  const [editUser,   setEditUser]   = useState(null)
  const [loading,    setLoading]    = useState(true)

  useEffect(() => {
    getUsers()
      .then(data => setUsers(data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const filtered = users.filter(u => {
    const matchSearch = u.full_name.toLowerCase().includes(search.toLowerCase()) ||
                        u.email.toLowerCase().includes(search.toLowerCase())
    const matchRole = filterRole === 'all' || u.role === filterRole
    return matchSearch && matchRole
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
          placeholder="🔍  Search by name or email..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className="filter-select" value={filterRole} onChange={e => setFilterRole(e.target.value)}>
          <option value="all">All Roles</option>
          <option value="recruiter">Recruiter</option>
          <option value="candidate">Candidate</option>
        </select>
      </div>

      <div className="section-card">
        <div className="section-header">
          <h3>All Users ({filtered.length})</h3>
          <div style={{ display: 'flex', gap: 8, fontSize: 13 }}>
            <span className="badge badge-role-recruiter">Recruiters: {users.filter(u => u.role === 'recruiter').length}</span>
            <span className="badge badge-role-candidate">Candidates: {users.filter(u => u.role === 'candidate').length}</span>
          </div>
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
                    <button className="btn-edit" onClick={() => setEditUser({ ...u })}>✏️ Edit</button>
                    <button
                      className={u.is_active ? 'btn-deactivate' : 'btn-activate'}
                      onClick={() => toggleStatus(u)}
                    >
                      {u.is_active ? '🔴 Deactivate' : '🟢 Activate'}
                    </button>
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

      {/* Edit Modal */}
      {editUser && (
        <div className="modal-overlay" onClick={() => setEditUser(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">
              Edit {editUser.role === 'candidate' ? 'Candidate' : 'Recruiter'}
            </h3>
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
            {editUser.role === 'recruiter' && (
              <div className="form-group">
                <label>Department</label>
                <input value={editUser.department || ''} onChange={e => setEditUser({ ...editUser, department: e.target.value })} />
              </div>
            )}
            {editUser.role === 'candidate' && (
              <>
                <div className="form-group">
                  <label>Gender</label>
                  <select value={editUser.gender || ''} onChange={e => setEditUser({ ...editUser, gender: e.target.value })}>
                    <option value="">Select</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Address</label>
                  <input value={editUser.address || ''} onChange={e => setEditUser({ ...editUser, address: e.target.value })} />
                </div>
              </>
            )}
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
