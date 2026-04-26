import { Navigate } from 'react-router-dom'

const ROLE_HOME = {
  admin:     '/admin/dashboard',
  recruiter: '/recruiter/dashboard',
  candidate: '/candidate/dashboard',
}

export default function ProtectedRoute({ children, allowedRole }) {
  const raw   = localStorage.getItem('irs_user')
  const token = localStorage.getItem('irs_token')

  // Not logged in — go to welcome
  if (!raw || !token) return <Navigate to="/" replace />

  let user
  try { user = JSON.parse(raw) } catch { return <Navigate to="/" replace /> }

  // Wrong role — redirect to their own dashboard
  if (allowedRole && user.role !== allowedRole) {
    return <Navigate to={ROLE_HOME[user.role] || '/'} replace />
  }

  return children
}
