// Redirect to unified login page
import { Navigate } from 'react-router-dom'
export default function CandidateLogin() {
  return <Navigate to="/login?role=candidate" replace />
}
