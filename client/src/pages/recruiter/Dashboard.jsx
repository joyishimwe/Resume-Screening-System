import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getJobs, getApplications } from '../../api'
import {
  IconBriefcase,
  IconUsers,
  IconCheckCircle,
  IconXCircle,
  IconPlus,
  IconChevronRight,
} from '../../components/Icons'

export default function RecruiterDashboard() {
  const navigate = useNavigate()
  const stored = JSON.parse(localStorage.getItem('irs_user') || '{}')
  const [jobs, setJobs] = useState([])
  const [apps, setApps] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([getJobs(), getApplications()])
      .then(([j, a]) => {
        setJobs(j)
        setApps(a)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const openJobs = jobs.filter((j) => j.status === 'open').length
  const shortlisted = apps.filter((a) => a.status === 'shortlisted').length
  const notShortlisted = apps.filter((a) => a.status === 'not_shortlisted').length

  const stats = [
    {
      label: 'Jobs posted',
      value: jobs.length,
      sub: `${openJobs} open`,
      className: 'stat-icon--jobs',
      Icon: IconBriefcase,
    },
    {
      label: 'Total applicants',
      value: apps.length,
      sub: 'Across all roles',
      className: 'stat-icon--applicants',
      Icon: IconUsers,
    },
    {
      label: 'Shortlisted',
      value: shortlisted,
      sub: 'Ready to review',
      className: 'stat-icon--shortlisted',
      Icon: IconCheckCircle,
    },
    {
      label: 'Not shortlisted',
      value: notShortlisted,
      sub: 'After screening',
      className: 'stat-icon--rejected',
      Icon: IconXCircle,
    },
  ]

  const name = stored.full_name || stored.name || 'Recruiter'

  return (
    <>
      <header className="rc-page-header">
        <h1>Welcome back, {name.split(' ')[0]}</h1>
        <p>
          Manage job postings, track applicants, and review screening results after each deadline.
        </p>
        <div className="rc-quick-actions">
          <button type="button" className="rc-btn-primary" onClick={() => navigate('/recruiter/post-job')}>
            <IconPlus size={18} />
            Post a job
          </button>
          <button type="button" className="rc-btn-outline" onClick={() => navigate('/recruiter/applicants')}>
            <IconUsers size={18} />
            View applicants
          </button>
        </div>
      </header>

      <div className="stats-grid">
        {stats.map((s) => (
          <div className="stat-card" key={s.label}>
            <div className={`stat-icon ${s.className}`}>
              <s.Icon size={22} />
            </div>
            <div className="stat-info">
              <span className="stat-value">{s.value}</span>
              <span className="stat-label">{s.label}</span>
              <span style={{ fontSize: 12, color: 'var(--rc-text-light)', marginTop: 2 }}>{s.sub}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="section-card">
        <div className="section-header">
          <h3>Recent jobs</h3>
          <button
            type="button"
            className="rc-btn-outline"
            style={{ padding: '6px 12px', fontSize: 13 }}
            onClick={() => navigate('/recruiter/edit-jobs')}
          >
            View all
            <IconChevronRight size={14} />
          </button>
        </div>

        {loading ? (
          <p className="rc-loading">Loading jobs…</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Job title</th>
                <th>Deadline</th>
                <th>Applicants</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {jobs.slice(0, 5).map((j) => (
                <tr key={j.id}>
                  <td style={{ fontWeight: 600 }}>{j.title}</td>
                  <td>{j.deadline?.split('T')[0] || '—'}</td>
                  <td>{apps.filter((a) => a.job_id === j.id).length}</td>
                  <td>
                    <span className={`badge ${j.status === 'open' ? 'badge-success' : 'badge-inactive'}`}>
                      {j.status}
                    </span>
                  </td>
                </tr>
              ))}
              {jobs.length === 0 && (
                <tr>
                  <td colSpan={4} className="empty-row">
                    No jobs posted yet.{' '}
                    <button
                      type="button"
                      className="rc-btn-primary"
                      style={{ marginTop: 12, display: 'inline-flex' }}
                      onClick={() => navigate('/recruiter/post-job')}
                    >
                      Post your first job
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
