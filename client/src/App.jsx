import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Welcome          from './pages/Welcome'
import Login            from './pages/Login'
import AdminLayout      from './pages/admin/Dashboard'
import DashboardHome    from './pages/admin/DashboardHome'
import AddUser          from './pages/admin/AddUser'
import ManageUsers      from './pages/admin/ManageUsers'
import AdminSettings    from './pages/admin/Settings'
import AuditLog         from './pages/admin/AuditLog'
import RetrainModel     from './pages/admin/RetrainModel'
import RecruiterLayout  from './pages/recruiter/Layout'
import RecruiterDashboard from './pages/recruiter/Dashboard'
import PostJob          from './pages/recruiter/PostJob'
import MyJobs           from './pages/recruiter/MyJobs'
import Applicants       from './pages/recruiter/Applicants'
import EditJobs         from './pages/recruiter/EditJobs'
import AIResults        from './pages/recruiter/AIResults'
import ModelVerification from './pages/recruiter/ModelVerification'
import AdminRegister     from './pages/AdminRegister'
import Register         from './pages/candidate/Register'
import ForgotPassword   from './pages/ForgotPassword'
import ResetPassword    from './pages/ResetPassword'
import CompleteProfile  from './pages/candidate/CompleteProfile'
import CandidateLayout  from './pages/candidate/Layout'
import CandidateDashboard from './pages/candidate/Dashboard'
import MatchingJobs     from './pages/candidate/MatchingJobs'
import MyApplications   from './pages/candidate/MyApplications'
import Notifications    from './pages/candidate/Notifications'
import CandidateProfile from './pages/candidate/Profile'
import About            from './pages/About'
import Unauthorized     from './pages/Unauthorized'
import ProtectedRoute   from './components/ProtectedRoute'

const ROLE_HOME = {
  admin:     '/admin/dashboard',
  recruiter: '/recruiter/dashboard',
  candidate: '/candidate/dashboard',
}

function SmartRedirect() {
  const raw   = localStorage.getItem('irs_user')
  const token = localStorage.getItem('irs_token')
  if (raw && token) {
    try {
      const user = JSON.parse(raw)
      if (ROLE_HOME[user.role]) return <Navigate to={ROLE_HOME[user.role]} replace />
    } catch {}
  }
  return <Navigate to="/" replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public */}
        <Route path="/"        element={<Welcome />} />
        <Route path="/login"   element={<Login />} />
        <Route path="/register"          element={<Register />} />
        <Route path="/admin/register"    element={<AdminRegister />} />
        <Route path="/forgot-password"   element={<ForgotPassword />} />
        <Route path="/reset-password"    element={<ResetPassword />} />
        <Route path="/about"   element={<About />} />
        <Route path="/candidate/complete-profile"
          element={<ProtectedRoute allowedRole="candidate"><CompleteProfile /></ProtectedRoute>}
        />

        {/* Admin */}
        <Route path="/admin" element={<ProtectedRoute allowedRole="admin"><AdminLayout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard"    element={<DashboardHome />} />
          <Route path="add-user"     element={<AddUser />} />
          <Route path="manage-users" element={<ManageUsers />} />
          <Route path="audit"        element={<AuditLog />} />
          <Route path="retrain"      element={<RetrainModel />} />
          <Route path="settings"     element={<AdminSettings />} />
        </Route>

        {/* Recruiter */}
        <Route path="/recruiter" element={<ProtectedRoute allowedRole="recruiter"><RecruiterLayout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/recruiter/dashboard" replace />} />
          <Route path="dashboard"  element={<RecruiterDashboard />} />
          <Route path="post-job"   element={<PostJob />} />
          <Route path="jobs"       element={<MyJobs />} />
          <Route path="applicants" element={<Applicants />} />
          <Route path="edit-jobs"  element={<EditJobs />} />
          <Route path="ai-results" element={<AIResults />} />
          <Route path="verify"     element={<ModelVerification />} />
        </Route>

        {/* Candidate */}
        <Route path="/candidate" element={<ProtectedRoute allowedRole="candidate"><CandidateLayout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/candidate/dashboard" replace />} />
          <Route path="dashboard"     element={<CandidateDashboard />} />
          <Route path="jobs"          element={<MatchingJobs />} />
          <Route path="applications"  element={<MyApplications />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile"       element={<CandidateProfile />} />
        </Route>

        <Route path="/unauthorized" element={<Unauthorized />} />
        <Route path="*" element={<SmartRedirect />} />
      </Routes>
    </BrowserRouter>
  )
}
