import { useState } from 'react'
import { useNavigate, Outlet, useLocation } from 'react-router-dom'
import './CandidateApp.css'

const tabs = [
  { icon: '🏠', label: 'Dashboard',      path: '/candidate/dashboard' },
  { icon: '⭐', label: 'My Applications', path: '/candidate/applications' },
  { icon: '🔔', label: 'Notifications',   path: '/candidate/notifications' },
  { icon: '👤', label: 'Profile / CV',    path: '/candidate/profile' },
]

export default function CandidateLayout() {
  const navigate  = useNavigate()
  const location  = useLocation()
  const stored    = JSON.parse(localStorage.getItem('irs_user') || '{}')
  const displayName = stored.full_name || stored.name || 'Candidate'
  const [drawerOpen, setDrawerOpen] = useState(false)

  const logout = () => {
    localStorage.removeItem('irs_user')
    localStorage.removeItem('irs_token')
    navigate('/')
  }

  return (
    <div className="ca-wrapper">
      {/* Navbar */}
      <nav className="ca-navbar">
        <button className="ca-hamburger" onClick={() => setDrawerOpen(true)}>☰</button>
        <div className="ca-navbar-brand"><span>🎯</span> RSS</div>
        <div className="ca-navbar-title">
          <div className="ca-navbar-main-title">Resume Screening System</div>
          <div className="ca-navbar-sub-title">AI-Powered Resume Screening · INES Ruhengeri</div>
        </div>
        <div className="ca-navbar-user">
          <span className="ca-navbar-username">{displayName}</span>
          <div className="ca-avatar">{displayName[0].toUpperCase()}</div>
        </div>
      </nav>

      {/* Tab bar — desktop */}
      <div className="ca-tabs">
        {tabs.map(t => (
          <div
            key={t.path}
            className={`ca-tab ${location.pathname === t.path ? 'active' : ''}`}
            onClick={() => navigate(t.path)}
          >
            <span className="ca-tab-icon">{t.icon}</span>
            {t.label}
          </div>
        ))}
      </div>

      {/* Drawer overlay */}
      {drawerOpen && (
        <div className="ca-drawer-overlay" onClick={() => setDrawerOpen(false)}>
          <div className="ca-drawer" onClick={e => e.stopPropagation()}>
            {/* Profile header */}
            <div className="ca-drawer-header">
              <div className="ca-drawer-avatar">
                {displayName[0].toUpperCase()}
              </div>
              <div className="ca-drawer-name">{displayName.toUpperCase()}</div>
            </div>

            {/* Menu items */}
            <nav className="ca-drawer-nav">
              {tabs.map(t => (
                <div
                  key={t.path}
                  className={`ca-drawer-item ${location.pathname === t.path ? 'active' : ''}`}
                  onClick={() => { navigate(t.path); setDrawerOpen(false) }}
                >
                  <span className="ca-drawer-icon">{t.icon}</span>
                  <span>{t.label}</span>
                </div>
              ))}
            </nav>

            {/* Logout */}
            <div className="ca-drawer-logout" onClick={logout}>
              <span>🚪</span> LOGOUT
            </div>
          </div>
        </div>
      )}

      {/* Page content */}
      <Outlet />
    </div>
  )
}
