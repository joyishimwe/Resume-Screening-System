import { useNavigate } from 'react-router-dom'
import { NavBrand } from './Logo'
import '../pages/Welcome.css'
import '../pages/Login.css'

export function LoginShell({ children }) {
  const navigate = useNavigate()

  return (
    <div className="lp-wrapper login-page">
      <nav className="lp-nav login-nav">
        <NavBrand onClick={() => navigate('/')} />
        <div className="lp-nav-links">
          <button type="button" className="lp-nav-link" onClick={() => navigate('/')}>
            Back to home
          </button>
        </div>
      </nav>
      <main className="login-main">{children}</main>
    </div>
  )
}
