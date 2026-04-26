import { useState } from 'react'
import { useNavigate, Outlet, useLocation } from 'react-router-dom'
import '../admin/Admin.css'

const navItems = [
  { icon: '🏠', label: 'Dashboard',    path: '/recruiter/dashboard' },
  { icon: '📝', label: 'Post Job',     path: '/recruiter/post-job' },
  { icon: '💼', label: 'My Jobs',      path: '/recruiter/jobs' },
  { icon: '✏️', label: 'Edit Jobs',    path: '/recruiter/edit-jobs' },
  { icon: '👥', label: 'Applicants',   path: '/recruiter/applicants' },
  { icon: '🤖', label: 'AI Results',   path: '/recruiter/ai-results' },
  { icon: '🔬', label: 'Verify Model', path: '/recruiter/verify' },
]

export default function RecruiterLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const navigate = useNavigate()
  const location = useLocation()
  const stored = JSON.parse(localStorage.getItem('irs_user') || '{}')
  const displayName = stored.full_name || stored.name || 'Recruiter'

  return (
    <div className="dashboard-layout">
      <aside className={`sidebar ${sidebarOpen ? 'open' : 'collapsed'}`}>
        <div className="sidebar-header">
          <span className="sidebar-logo">🎯</span>
          {sidebarOpen && <span className="sidebar-title">RSS Recruiter</span>}
        </div>
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <div
              key={item.label}
              className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
              onClick={() => navigate(item.path)}
            >
              <span className="nav-icon">{item.icon}</span>
              {sidebarOpen && <span className="nav-label">{item.label}</span>}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="nav-item logout" onClick={() => { localStorage.removeItem('irs_user'); localStorage.removeItem('irs_token'); navigate('/') }}>
            <span className="nav-icon">🚪</span>
            {sidebarOpen && <span className="nav-label">Logout</span>}
          </div>
        </div>
      </aside>

      <div className={`main-content ${sidebarOpen ? '' : 'expanded'}`}>
        <header className="topbar">
          <button className="toggle-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>☰</button>
          <h2 className="page-title">
            {navItems.find(n => n.path === location.pathname)?.label || 'Recruiter'}
          </h2>
          <div className="topbar-right">
            <span className="admin-badge">Recruiter</span>
            <div className="avatar">{displayName[0].toUpperCase()}</div>
          </div>
        </header>
        <main className="content-area">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
