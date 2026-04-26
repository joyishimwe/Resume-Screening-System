import { useState, useEffect } from 'react'
import { getNotifications, markNotificationRead } from '../../api'

const TYPE_CONFIG = {
  auto_applied:    { icon: 'ℹ️', badgeClass: 'badge-info',    badgeLabel: 'Auto-Applied' },
  shortlisted:     { icon: '✅', badgeClass: 'badge-success', badgeLabel: 'Shortlisted' },
  not_shortlisted: { icon: '❌', badgeClass: 'badge-danger',  badgeLabel: 'Not Shortlisted' },
  info:            { icon: 'ℹ️', badgeClass: 'badge-info',    badgeLabel: 'Info' },
}

function getNotifMessage(n) {
  switch (n.type) {
    case 'auto_applied':
      return `Your CV was automatically applied to ${n.job_title || n.title} (${n.message.match(/(\d+(?:\.\d+)?)%/)?.[1] || ''}% match)`
    case 'shortlisted':
      return `Congratulations! You are shortlisted for ${n.job_title || n.title}`
    case 'not_shortlisted':
      return `Not shortlisted for ${n.job_title || n.title}`
    default:
      return n.message
  }
}

export default function Notifications() {
  const [notifs,  setNotifs]  = useState([])
  const [loading, setLoading] = useState(true)

  const unreadCount = notifs.filter(n => !n.is_read).length

  useEffect(() => {
    getNotifications()
      .then(data => setNotifs(data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  async function handleClick(n) {
    if (n.is_read) return
    try {
      await markNotificationRead(n.id)
      setNotifs(prev => prev.map(x => x.id === n.id ? { ...x, is_read: 1 } : x))
    } catch (err) {
      console.error('Failed to mark as read:', err)
    }
  }

  return (
    <div>
      <div className="section-card">
        <div className="section-header">
          <h3>
            Notifications ({notifs.length})
            {unreadCount > 0 && (
              <span style={{
                marginLeft: 8,
                background: 'var(--danger)',
                color: '#fff',
                borderRadius: '50%',
                padding: '2px 8px',
                fontSize: 12,
                fontWeight: 700,
              }}>
                {unreadCount}
              </span>
            )}
          </h3>
        </div>

        {loading ? (
          <p style={{ padding: 24, color: 'var(--text-light)' }}>Loading...</p>
        ) : (
          <div className="notif-list">
            {notifs.length === 0 && (
              <p style={{ padding: 24, textAlign: 'center', color: 'var(--text-light)' }}>
                No notifications yet. Results appear here after AI screening.
              </p>
            )}
            {notifs.map(n => {
              const cfg = TYPE_CONFIG[n.type] || TYPE_CONFIG.info
              return (
                <div
                  key={n.id}
                  className={`notif-item${!n.is_read ? ' unread' : ''}`}
                  style={{ cursor: !n.is_read ? 'pointer' : 'default', opacity: n.is_read ? 0.75 : 1 }}
                  onClick={() => handleClick(n)}
                >
                  <div className="notif-icon">{cfg.icon}</div>
                  <div className="notif-body">
                    <p className="notif-message">{getNotifMessage(n)}</p>
                    <span className="notif-date">
                      {n.created_at?.split('T')[0]} · {n.job_title || ''}
                    </span>
                  </div>
                  <span className={`badge ${cfg.badgeClass}`}>{cfg.badgeLabel}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
