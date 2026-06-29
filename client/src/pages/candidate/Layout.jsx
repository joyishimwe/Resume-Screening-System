import { useState, useEffect } from 'react'
import { useNavigate, Outlet, useLocation } from 'react-router-dom'
import { getNotifications } from '../../api'
import {
  IconHome,
  IconBriefcase,
  IconFileText,
  IconBell,
  IconUser,
  IconLogOut,
  IconMenu,
} from '../../components/Icons'
import { SidebarBrand } from '../../components/Logo'
import './CandidatePortal.css'

const navItems = [
  { Icon: IconHome, label: 'Dashboard', path: '/candidate/dashboard' },
  { Icon: IconFileText, label: 'My applications', path: '/candidate/applications' },
  { Icon: IconBell, label: 'Notifications', path: '/candidate/notifications' },
  { Icon: IconUser, label: 'Profile / CV', path: '/candidate/profile' },
]

export default function CandidateLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const stored = JSON.parse(localStorage.getItem('irs_user') || '{}')
  const displayName = stored.full_name || stored.name || 'Candidate'
  const initials = displayName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768)
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    getNotifications()
      .then((data) => setUnreadCount(data.filter((n) => !n.is_read).length))
      .catch(() => {})
  }, [location.pathname])

  useEffect(() => {
    const handler = () => setUnreadCount(0)
    window.addEventListener('notifications-read', handler)
    return () => window.removeEventListener('notifications-read', handler)
  }, [])

  useEffect(() => {
    const refreshUnread = () => {
      getNotifications()
        .then((data) => setUnreadCount(data.filter((n) => !n.is_read).length))
        .catch(() => {})
    }
    window.addEventListener('notifications-updated', refreshUnread)
    const interval = setInterval(refreshUnread, 60000)
    return () => {
      window.removeEventListener('notifications-updated', refreshUnread)
      clearInterval(interval)
    }
  }, [])

  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth < 768
      setIsMobile(mobile)
      if (mobile) setSidebarOpen(false)
    }
    window.addEventListener('resize', onResize)
    onResize()
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const handleNav = (path) => {
    navigate(path)
    if (isMobile) setSidebarOpen(false)
  }

  const handleLogout = () => {
    localStorage.removeItem('irs_user')
    localStorage.removeItem('irs_token')
    navigate('/')
  }

  const pageTitle =
    navItems.find((n) => n.path === location.pathname)?.label ||
    (location.pathname.includes('/jobs') ? 'Matching jobs' : 'Dashboard')

  return (
    <div className="candidate-layout">
      <div className="dashboard-layout">
        {isMobile && sidebarOpen && (
          <div className="cp-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
        )}

        <aside
          className={`sidebar ${sidebarOpen ? 'open' : 'collapsed'}`}
          style={
            isMobile
              ? {
                  transform: sidebarOpen ? 'translateX(0)' : 'translateX(-100%)',
                  width: 260,
                  zIndex: 100,
                }
              : {}
          }
        >
          <div className="sidebar-header">
            <SidebarBrand
              size={28}
              subtitle="Candidate Portal"
              expanded={sidebarOpen || isMobile}
            />
          </div>

          <nav className="sidebar-nav">
            {navItems.map(({ Icon, label, path }) => (
              <button
                key={path}
                type="button"
                className={`nav-item ${location.pathname === path ? 'active' : ''}`}
                onClick={() => handleNav(path)}
              >
                <span className="nav-icon">
                  <Icon size={20} />
                  {path === '/candidate/notifications' && unreadCount > 0 && (
                    <span className="nav-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
                  )}
                </span>
                {(sidebarOpen || isMobile) && <span className="nav-label">{label}</span>}
              </button>
            ))}
          </nav>

          <div className="sidebar-footer">
            <button type="button" className="nav-item logout" onClick={handleLogout}>
              <span className="nav-icon">
                <IconLogOut size={20} />
              </span>
              {(sidebarOpen || isMobile) && <span className="nav-label">Logout</span>}
            </button>
          </div>
        </aside>

        <div className={`main-content ${sidebarOpen && !isMobile ? '' : 'expanded'}`}>
          <header className="topbar">
            <button
              type="button"
              className="toggle-btn"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle menu"
            >
              <IconMenu size={20} />
            </button>
            <h2 className="page-title">{pageTitle}</h2>
            <div className="topbar-right">
              {!isMobile && <span className="role-badge">Candidate</span>}
              <div className="avatar">{initials}</div>
            </div>
          </header>
          <main className="content-area">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
