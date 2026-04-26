import { useNavigate } from 'react-router-dom'

const ROLE_HOME = {
  admin:     '/admin/dashboard',
  recruiter: '/recruiter/dashboard',
  candidate: '/candidate/dashboard',
}

export default function Unauthorized() {
  const navigate  = useNavigate()
  const stored    = JSON.parse(localStorage.getItem('irs_user') || '{}')
  const home      = ROLE_HOME[stored.role] || '/'

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center',
      justifyContent: 'center', background: '#f0f2f5', fontFamily: 'Segoe UI, sans-serif'
    }}>
      <div style={{
        background: '#fff', borderRadius: 16, padding: '48px 40px',
        textAlign: 'center', maxWidth: 420, boxShadow: '0 4px 24px rgba(0,0,0,0.1)'
      }}>
        <div style={{ fontSize: 56, marginBottom: 16 }}>🔒</div>
        <h2 style={{ color: '#202124', marginBottom: 8 }}>Access Denied</h2>
        <p style={{ color: '#5f6368', fontSize: 14, marginBottom: 28 }}>
          You don't have permission to access this page.<br />
          Your role is <strong>{stored.role || 'unknown'}</strong>.
        </p>
        <button
          onClick={() => navigate(home)}
          style={{
            background: '#7c4dff', color: '#fff', border: 'none',
            borderRadius: 8, padding: '12px 28px', fontSize: 14,
            fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit'
          }}
        >
          Go to My Dashboard
        </button>
      </div>
    </div>
  )
}
