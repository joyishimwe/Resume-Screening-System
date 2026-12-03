const BASE = import.meta.env.VITE_API_URL || '/api'

const token = () => localStorage.getItem('irs_token')

async function req(url, options = {}) {
  let res
  try {
    res = await fetch(BASE + url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token() ? { Authorization: `Bearer ${token()}` } : {}),
        ...options.headers,
      },
    })
  } catch (networkErr) {
    throw new Error('Cannot connect to server. Please make sure the server is running.')
  }

  // Safely parse JSON — server may return empty body on crash/restart
  let data = {}
  try {
    const text = await res.text()
    if (text) data = JSON.parse(text)
  } catch {
    if (!res.ok) throw new Error(`Server error (${res.status}). Please restart the server and try again.`)
    return {}
  }

  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`)
  return data
}

// ── Auth ──
export const loginUser = (email, password) => req('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
export const verifyOTP  = (email, otp)      => req('/auth/verify-otp', { method: 'POST', body: JSON.stringify({ email, otp }) })
export const loginCandidate    = (email, password) => loginUser(email, password)
export const registerCandidate = (payload)         => req('/candidates/register', { method: 'POST', body: JSON.stringify(payload) })

// ── Users (admin) ──
export const getUsers        = ()           => req('/users')
export const addRecruiter    = (payload)    => req('/users', { method: 'POST', body: JSON.stringify(payload) })
export const updateUser          = (id, data)      => req(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) })
export const updateMyProfile     = (data)          => req('/users/me', { method: 'PUT', body: JSON.stringify(data) })
export const toggleUserStatus    = (id, is_active)  => req(`/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ is_active }) })
export const updateCandidate     = (id, data)       => req(`/users/candidate/${id}`, { method: 'PUT', body: JSON.stringify(data) })
export const toggleCandidateStatus = (id, is_active) => req(`/users/candidate/${id}/status`, { method: 'PATCH', body: JSON.stringify({ is_active }) })
export const changePassword  = (old_password, new_password) => req('/users/me/password', { method: 'PUT', body: JSON.stringify({ old_password, new_password }) })

// ── Jobs ──
export const getJobs         = ()        => req('/jobs')
export const getJob          = (id)      => req(`/jobs/${id}`)
export const postJob         = (payload) => req('/jobs', { method: 'POST', body: JSON.stringify(payload) })
export const updateJob       = (id, payload) => req(`/jobs/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
export const deleteJob       = (id)      => req(`/jobs/${id}`, { method: 'DELETE' })

// ── Candidate ──
export const getMatchingJobs    = ()     => req('/candidates/jobs')
export const getAllJobsForCandidate = ()  => req('/candidates/all-jobs')
export const getCandidateStats  = ()     => req('/candidates/stats')
export const getCompletenessScore = ()   => req('/candidates/me/completeness')
export const updateCandidateProfile = (data) => req('/candidates/me', { method: 'PUT', body: JSON.stringify(data) })
export const changeCandidatePassword = (old_password, new_password) => req('/candidates/me/password', { method: 'PUT', body: JSON.stringify({ old_password, new_password }) })

// ── Applications ──
export const getApplications    = ()          => req('/applications')           // recruiter
export const getMyApplications  = ()          => req('/applications/mine')      // candidate
export const getNotifications   = ()          => req('/notifications')
export const markNotificationRead = (id)      => req(`/notifications/${id}/read`, { method: 'PATCH' })
export const applyForJob        = (job_id)    => req('/applications', { method: 'POST', body: JSON.stringify({ job_id }) })
export const rescreenApplications = ()         => req('/applications/rescreen', { method: 'POST' })

// ── Admin stats ──
export const getAdminStats = async () => {
  const [jobs, users, apps] = await Promise.all([
    req('/jobs'),
    req('/users'),
    req('/applications'),
  ])
  return {
    totalJobs:       jobs.length,
    totalCandidates: users.filter(u => u.role === 'candidate').length,
    totalRecruiters: users.filter(u => u.role === 'recruiter').length,
    shortlisted:     apps.filter(a => a.status === 'shortlisted').length,
  }
}

// ── Resume ──
export async function uploadResume(file) {
  const formData = new FormData()
  formData.append('resume', file)
  const res = await fetch('/api/resume/upload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token()}` },
    body: formData,
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message)
  return data
}

export const getResumeStatus    = () => req('/resume/status')
export const getExtractedResume = () => req('/resume/extracted')
export const getCandidateProfile = () => req('/candidates/me/profile')
export const getCVAnalysis      = () => req('/resume/analysis')

// ── Audit ──
export const getAuditLogs  = (qs = '') => req(`/audit${qs ? '?' + qs : ''}`)
export const getAuditStats = ()        => req('/audit/stats')

// ── ML Verification ──
export const verifyApplication = (appId) => req(`/screening/verify/${appId}`, { method: 'POST' })
export const getMLStatus       = ()       => req('/screening/status')
