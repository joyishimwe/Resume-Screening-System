import { useState, useEffect } from 'react'
import { useNavigate, Outlet, useLocation } from 'react-router-dom'
import { IconHome, IconPlus, IconUsers, IconFileText, IconSettings, IconLogOut } from '../../components/Icons'
import { SidebarBrand } from '../../components/Logo'
import './Admin.css'

const navItems = [
  { Icon: IconHome,      label: 'Dashboard',     path: '/admin/dashboard' },
  { Icon: IconPlus,      label: 'Add Recruiter', path: '/admin/add-user' },
  { Icon: IconUsers,     label: 'Manage Users',  path: '/admin/manage-users' },
  { Icon: IconFileText,  label: 'Audit Log',     path: '/admin/audit' },
  { Icon: IconSettings,  label: 'Settings',      path: '/admin/settings' },
]

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [isMobile,    setIsMobile]    = useState(window.innerWidth < 768)
  const navigate  = useNavigate()
  const location  = useLocation()
  const stored    = JSON.parse(localStorage.getItem('irs_user') || '{}')
  const displayName = stored.full_name || stored.name || 'Admin'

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

  // Close sidebar on mobile nav
  const handleNav = (path) => {
    navigate(path)
    if (isMobile) setSidebarOpen(false)
  }

  return (
    <div className="dashboard-layout">
      {/* Mobile backdrop */}
      {isMobile && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: 'fixed', inset: 0,
            background: 'rgba(15,23,42,0.55)',
            backdropFilter: 'blur(3px)',
            zIndex: 99,
          }}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'open' : 'collapsed'}`}
        style={isMobile ? {
          transform: sidebarOpen ? 'translateX(0)' : 'translateX(-100%)',
          width: 260,
          zIndex: 100,
        } : {}}
      >
        <div className="sidebar-header">
          <SidebarBrand
            size={22}
            subtitle="Admin"
            expanded={sidebarOpen || isMobile}
          />
        </div>
        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const IconComp = item.Icon
            return (
              <div
                key={item.label}
                className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
                onClick={() => handleNav(item.path)}
              >
                <span className="nav-icon"><IconComp size={18} /></span>
                {(sidebarOpen || isMobile) && <span className="nav-label">{item.label}</span>}
              </div>
            )
          })}
        </nav>
        <div className="sidebar-footer">
          <div className="nav-item logout" onClick={() => { localStorage.removeItem('irs_user'); localStorage.removeItem('irs_token'); navigate('/') }}>
            <span className="nav-icon"><IconLogOut size={18} /></span>
            {(sidebarOpen || isMobile) && <span className="nav-label">Logout</span>}
          </div>
        </div>
      </aside>

      <div className={`main-content ${sidebarOpen && !isMobile ? '' : 'expanded'}`}>
        <header className="topbar">
          <button className="toggle-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>Menu</button>
          <h2 className="page-title">
            {navItems.find(n => n.path === location.pathname)?.label || 'Admin'}
          </h2>
          <div className="topbar-right">
            {!isMobile && <span className="admin-badge">Admin</span>}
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
