import { useState, useEffect } from 'react'
import { getNotifications, markNotificationRead } from '../../api'

const TYPE_CONFIG = {
  auto_applied: { dotClass: 'notif-dot--info', badgeClass: 'badge-pending', badgeLabel: 'Auto-applied' },
  shortlisted: { dotClass: 'notif-dot--success', badgeClass: 'badge-success', badgeLabel: 'Shortlisted' },
  not_shortlisted: { dotClass: 'notif-dot--danger', badgeClass: 'badge-danger', badgeLabel: 'Not shortlisted' },
  info: { dotClass: 'notif-dot--info', badgeClass: 'badge-inactive', badgeLabel: 'Info' },
}

function getNotifMessage(n) {
  switch (n.type) {
    case 'auto_applied':
      return `Your CV was automatically applied to ${n.job_title || n.title}`
    case 'shortlisted':
      return `You are shortlisted for ${n.job_title || n.title}`
    case 'not_shortlisted':
      return `Not shortlisted for ${n.job_title || n.title}`
    case 'info':
      return n.message || `There is another job available that matches your CV. You can apply.`
    default:
      return n.message
  }
}

function formatTimeAgo(dateStr) {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now - date
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return dateStr.split('T')[0]
}

export default function Notifications() {
  const [notifs, setNotifs] = useState([])
  const [loading, setLoading] = useState(true)

  const unreadNotifs = notifs.filter((n) => !n.is_read)
  const readNotifs = notifs.filter((n) => n.is_read)

  const loadNotifs = () => {
    getNotifications()
      .then((data) => {
        setNotifs(data)
        window.dispatchEvent(new CustomEvent('notifications-updated'))
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadNotifs()
  }, [])

  async function handleClick(n) {
    if (n.is_read) return
    try {
      await markNotificationRead(n.id)
      const updated = notifs.map((x) => (x.id === n.id ? { ...x, is_read: 1 } : x))
      setNotifs(updated)
      if (updated.filter((x) => !x.is_read).length === 0) {
        window.dispatchEvent(new CustomEvent('notifications-read'))
      }
    } catch (err) {
      console.error('Failed to mark as read:', err)
    }
  }

  async function markAllRead() {
    const unread = notifs.filter((n) => !n.is_read)
    await Promise.all(unread.map((n) => markNotificationRead(n.id).catch(() => {})))
    setNotifs((prev) => prev.map((n) => ({ ...n, is_read: 1 })))
    window.dispatchEvent(new CustomEvent('notifications-read'))
  }

  return (
    <div>
      <header className="cp-page-header" style={{ marginBottom: 20 }}>
        <h1>Notifications</h1>
        <p>Updates about your applications and screening results.</p>
      </header>

      {/* ── Unread section ── */}
      <div className="section-card" style={{ marginBottom: 24 }}>
        <div className="section-header">
          <h3>
            Inbox
            {unreadNotifs.length > 0 && (
              <span
                style={{
                  marginLeft: 8,
                  background: 'var(--cp-danger)',
                  color: '#fff',
                  borderRadius: 20,
                  padding: '2px 10px',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {unreadNotifs.length} new
              </span>
            )}
          </h3>
          {unreadNotifs.length > 0 && (
            <button type="button" className="cp-btn-sm cp-btn-sm--outline" onClick={markAllRead}>
              Mark all as read
            </button>
          )}
        </div>

        {loading ? (
          <p className="cp-loading">Loading notifications…</p>
        ) : (
          <div className="notif-list">
            {unreadNotifs.length === 0 && (
              <p style={{ padding: 24, textAlign: 'center', color: 'var(--cp-text-light)' }}>
                No new notifications. All caught up.
              </p>
            )}
            {unreadNotifs.map((n) => {
              const cfg = TYPE_CONFIG[n.type] || TYPE_CONFIG.info
              return (
                <div
                  key={n.id}
                  className="notif-item unread"
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleClick(n)}
                >
                  <span className={`notif-dot ${cfg.dotClass}`} />
                  <div className="notif-body">
                    <p className="notif-message">{getNotifMessage(n)}</p>
                    <span className="notif-date">
                      {formatTimeAgo(n.created_at)} · {n.job_title || ''}
                    </span>
                  </div>
                  <span className={`badge ${cfg.badgeClass}`}>{cfg.badgeLabel}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* ── Read / History section ── */}
      {!loading && readNotifs.length > 0 && (
        <div className="section-card">
          <div className="section-header">
            <h3 style={{ color: 'var(--cp-text-muted)' }}>
              Previously read
              <span style={{ marginLeft: 8, fontSize: 12, fontWeight: 600, color: 'var(--cp-text-light)' }}>
                {readNotifs.length}
              </span>
            </h3>
          </div>
          <div className="notif-list">
            {readNotifs.map((n) => {
              const cfg = TYPE_CONFIG[n.type] || TYPE_CONFIG.info
              return (
                <div key={n.id} className="notif-item read">
                  <span className={`notif-dot ${cfg.dotClass}`} style={{ opacity: 0.5 }} />
                  <div className="notif-body">
                    <p className="notif-message" style={{ color: 'var(--cp-text-muted)', fontWeight: 400 }}>
                      {getNotifMessage(n)}
                    </p>
                    <span className="notif-date">
                      {formatTimeAgo(n.created_at)} · {n.job_title || ''}
                    </span>
                  </div>
                  <span className={`badge ${cfg.badgeClass}`} style={{ opacity: 0.7 }}>{cfg.badgeLabel}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
