import { useState, useEffect, useCallback } from 'react'
import { getAuditLogs, getAuditStats } from '../../api'

const ACTION_META = {
  login:                { icon: 'In', color: '#e85d4c', label: 'Login' },
  login_failed:         { icon: 'F', color: '#ef4444', label: 'Login Failed' },
  user_registered:      { icon: 'R', color: '#10b981', label: 'Registered' },
  user_created:         { icon: 'C', color: '#10b981', label: 'User Created' },
  user_activated:       { icon: 'A', color: '#10b981', label: 'Activated' },
  user_deactivated:     { icon: 'D', color: '#f59e0b', label: 'Deactivated' },
  job_created:          { icon: 'J', color: '#e85d4c', label: 'Job Posted' },
  job_deleted:          { icon: 'Del', color: '#ef4444', label: 'Job Deleted' },
  application_submitted:{ icon: 'Ap', color: '#d14f3f', label: 'Applied' },
  cv_uploaded:          { icon: 'CV', color: '#0ea5e9', label: 'CV Uploaded' },
  auto_applied:         { icon: 'Au', color: '#10b981', label: 'Auto Applied' },
  screened:             { icon: 'Sc', color: '#f59e0b', label: 'Screened' },
  shortlisted:          { icon: 'Sh', color: '#10b981', label: 'Shortlisted' },
  rejected:             { icon: 'Re', color: '#ef4444', label: 'Rejected' },
}

const ENTITY_COLORS = {
  auth:        '#e85d4c',
  user:        '#10b981',
  candidate:   '#d14f3f',
  job:         '#0ea5e9',
  application: '#f59e0b',
  resume:      '#ec4899',
}

function ActionBadge({ action }) {
  const m = ACTION_META[action] || { icon: '·', color: '#64748b', label: action }
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      background: m.color + '18', color: m.color,
      border: `1px solid ${m.color}40`,
      borderRadius: 20, padding: '3px 10px',
      fontSize: 12, fontWeight: 700,
    }}>
      {m.icon} {m.label}
    </span>
  )
}

function EntityBadge({ type }) {
  const color = ENTITY_COLORS[type] || '#64748b'
  return (
    <span style={{
      background: color + '15', color,
      borderRadius: 20, padding: '2px 9px',
      fontSize: 11, fontWeight: 700,
      textTransform: 'uppercase', letterSpacing: 0.5,
    }}>{type}</span>
  )
}

function RoleBadge({ role }) {
  const map = { admin: '#e85d4c', recruiter: '#d14f3f', candidate: '#10b981', system: '#64748b' }
  const color = map[role] || '#64748b'
  return (
    <span style={{
      background: color + '15', color,
      borderRadius: 20, padding: '2px 9px',
      fontSize: 11, fontWeight: 700,
    }}>{role || '—'}</span>
  )
}

function StatCard({ icon, label, value, color }) {
  return (
    <div style={{
      background: '#fff', borderRadius: 'var(--radius-lg)',
      padding: '18px 20px', border: '1px solid var(--border)',
      boxShadow: 'var(--shadow-sm)',
      display: 'flex', alignItems: 'center', gap: 14,
    }}>
      <div style={{
        width: 48, height: 48, borderRadius: 12, flexShrink: 0,
        background: color + '18', color,
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22,
      }}>{icon}</div>
      <div>
        <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--text)', lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 3, fontWeight: 500 }}>{label}</div>
      </div>
    </div>
  )
}

export default function AuditLog() {
  const [logs,    setLogs]    = useState([])
  const [stats,   setStats]   = useState(null)
  const [loading, setLoading] = useState(true)
  const [search,  setSearch]  = useState('')
  const [action,  setAction]  = useState('')
  const [entity,  setEntity]  = useState('')
  const [from,    setFrom]    = useState('')
  const [to,      setTo]      = useState('')

  const fetchLogs = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (search) params.set('search', search)
      if (action) params.set('action', action)
      if (entity) params.set('entity_type', entity)
      if (from)   params.set('from', from)
      if (to)     params.set('to', to)
      params.set('limit', '300')
      const data = await getAuditLogs(params.toString())
      setLogs(data)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [search, action, entity, from, to])

  useEffect(() => {
    getAuditStats().then(setStats).catch(console.error)
  }, [])

  useEffect(() => {
    const t = setTimeout(fetchLogs, 300)
    return () => clearTimeout(t)
  }, [fetchLogs])

  const exportCSV = () => {
    const headers = ['ID', 'Action', 'Entity Type', 'Entity ID', 'Actor', 'Email', 'Role', 'Detail', 'IP', 'Timestamp']
    const rows = logs.map(l => [
      l.id, l.action, l.entity_type, l.entity_id || '',
      l.actor_name || '', l.actor_email || '', l.performed_by_role || '',
      (l.detail || '').replace(/,/g, ';'), l.ip_address || '',
      new Date(l.created_at).toLocaleString(),
    ])
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url; a.download = `audit_log_${new Date().toISOString().split('T')[0]}.csv`
    a.click(); URL.revokeObjectURL(url)
  }

  const clearFilters = () => { setSearch(''); setAction(''); setEntity(''); setFrom(''); setTo('') }

  return (
    <div style={{ zoom: 0.85, transformOrigin: 'top left' }}>
      <p className="welcome-text">Complete record of all system actions — logins, job posts, applications, CV uploads, and user management.</p>

      {/* ── Stats ── */}
      {stats && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 28 }}>
          <StatCard icon="Ev" label="Total Events"   value={stats.total}  color="#e85d4c" />
          <StatCard icon="To" label="Today"          value={stats.today}  color="#10b981" />
          <StatCard icon="In" label="Logins Today"   value={stats.byAction?.find(a => a.action === 'login')?.cnt || 0} color="#0ea5e9" />
          <StatCard icon="Fl" label="Failed Logins"  value={stats.byAction?.find(a => a.action === 'login_failed')?.cnt || 0} color="#ef4444" />
        </div>
      )}

      {/* ── Filters ── */}
      <div className="section-card" style={{ marginBottom: 22 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          {/* Search */}
          <div style={{ flex: 1, minWidth: 200 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 }}>Search</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg)', border: '1.5px solid var(--border)', borderRadius: 'var(--radius)', padding: '9px 14px' }}>
              <span>Search</span>
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Actor name, email, detail..."
                style={{ border: 'none', outline: 'none', fontSize: 14, background: 'transparent', width: '100%', fontFamily: 'var(--sans)' }}
              />
              {search && <button onClick={() => setSearch('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: 16, padding: 0 }}>Clear</button>}
            </div>
          </div>

          {/* Action */}
          <div style={{ minWidth: 160 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 }}>Action</label>
            <select value={action} onChange={e => setAction(e.target.value)} className="filter-select" style={{ width: '100%' }}>
              <option value="">All Actions</option>
              {Object.entries(ACTION_META).map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
            </select>
          </div>

          {/* Entity */}
          <div style={{ minWidth: 140 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 }}>Entity</label>
            <select value={entity} onChange={e => setEntity(e.target.value)} className="filter-select" style={{ width: '100%' }}>
              <option value="">All Entities</option>
              {Object.keys(ENTITY_COLORS).map(k => <option key={k} value={k}>{k}</option>)}
            </select>
          </div>

          {/* Date range */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 }}>From</label>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="filter-select" />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 }}>To</label>
            <input type="date" value={to} onChange={e => setTo(e.target.value)} className="filter-select" />
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <button onClick={clearFilters} className="btn-cancel" style={{ height: 42 }}>Clear</button>
            <button onClick={exportCSV} className="btn-submit" style={{ height: 42, display: 'flex', alignItems: 'center', gap: 6 }}>
              Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* ── Log table ── */}
      <div className="section-card">
        <div className="section-header">
          <h3>Audit Events</h3>
          <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 600 }}>
            {loading ? 'Loading...' : `${logs.length} record${logs.length !== 1 ? 's' : ''}`}
          </span>
        </div>

        {loading ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--text-light)', fontSize: 14 }}>
            Loading audit logs...
          </div>
        ) : logs.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--text-light)', fontSize: 14 }}>
            <div style={{ fontSize: 28, marginBottom: 10, color: 'var(--text-muted)', fontWeight: 700 }}>No logs</div>
            No audit events found.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Actor</th>
                  <th>Role</th>
                  <th>Detail</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map(l => (
                  <tr key={l.id}>
                    <td style={{ color: 'var(--text-light)', fontSize: 12 }}>{l.id}</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {new Date(l.created_at).toLocaleString()}
                    </td>
                    <td><ActionBadge action={l.action} /></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <EntityBadge type={l.entity_type} />
                        {l.entity_id && <span style={{ fontSize: 11, color: 'var(--text-light)' }}>#{l.entity_id}</span>}
                      </div>
                    </td>
                    <td>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{l.actor_name || '—'}</div>
                        {l.actor_email && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{l.actor_email}</div>}
                      </div>
                    </td>
                    <td><RoleBadge role={l.performed_by_role} /></td>
                    <td style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 280 }}>
                      <span title={l.detail} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 280 }}>
                        {l.detail || '—'}
                      </span>
                    </td>
                    <td style={{ fontSize: 11, color: 'var(--text-light)', fontFamily: 'monospace' }}>
                      {l.ip_address || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
