import { useState, useEffect } from 'react'
import { useNavigate, Outlet, useLocation } from 'react-router-dom'
import {
  IconHome,
  IconPlus,
  IconList,
  IconUsers,
  IconLogOut,
  IconMenu,
} from '../../components/Icons'
import { SidebarBrand } from '../../components/Logo'
import './Recruiter.css'

const navItems = [
  { Icon: IconHome, label: 'Dashboard', path: '/recruiter/dashboard' },
  { Icon: IconPlus, label: 'Post New Job', path: '/recruiter/post-job' },
  { Icon: IconList, label: 'View Posted Jobs', path: '/recruiter/edit-jobs' },
  { Icon: IconUsers, label: 'All Applicants', path: '/recruiter/applicants' },
]

export default function RecruiterLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768)
  const navigate = useNavigate()
  const location = useLocation()
  const stored = JSON.parse(localStorage.getItem('irs_user') || '{}')
  const displayName = stored.full_name || stored.name || 'Recruiter'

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

  return (
    <div className="recruiter-layout">
      <div className="dashboard-layout">
        {isMobile && sidebarOpen && (
          <div className="rc-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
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
              subtitle="Recruiter"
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
            <h2 className="page-title">
              {navItems.find((n) => n.path === location.pathname)?.label || 'Recruiter'}
            </h2>
            <div className="topbar-right">
              {!isMobile && <span className="role-badge">Recruiter</span>}
              <div className="avatar">{displayName[0].toUpperCase()}</div>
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
