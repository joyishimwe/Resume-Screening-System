import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getMyApplications } from '../../api'
import {
  IconBriefcase,
  IconCheckCircle,
  IconXCircle,
  IconClock,
  IconMapPin,
  IconCalendar,
  IconSearch,
  IconChevronRight,
  IconFileText,
} from '../../components/Icons'

const SORT_OPTIONS = [
  { id: 'newest', label: 'Newest first' },
  { id: 'oldest', label: 'Oldest first' },
  { id: 'match_desc', label: 'Highest match' },
  { id: 'match_asc', label: 'Lowest match' },
]

function daysLeft(deadline) {
  if (!deadline) return null
  return Math.ceil((new Date(deadline) - new Date()) / 86400000)
}

function timeUntilDeadline(deadline) {
  if (!deadline) return null
  const diff = new Date(deadline) - new Date()
  if (diff <= 0) return null
  const days = Math.floor(diff / 86400000)
  const hours = Math.floor((diff % 86400000) / 3600000)
  const minutes = Math.floor((diff % 3600000) / 60000)
  if (days > 0) return `${days}d ${hours}h ${minutes}m until screening`
  if (hours > 0) return `${hours}h ${minutes}m until screening`
  return `${minutes}m until screening`
}

function deadlinePassed(deadline) {
  if (!deadline) return false
  return new Date(deadline) < new Date()
}

function statusConfig(status) {
  if (status === 'shortlisted') {
    return {
      cardClass: 'cp-app-card--shortlisted',
      badgeClass: 'badge-success',
      label: 'Shortlisted',
      accent: 'var(--cp-accent)',
    }
  }
  if (status === 'not_shortlisted') {
    return {
      cardClass: 'cp-app-card--rejected',
      badgeClass: 'badge-danger',
      label: 'Not shortlisted',
      accent: 'var(--cp-danger)',
    }
  }
  return {
    cardClass: 'cp-app-card--pending',
    badgeClass: 'badge-pending',
    label: 'Pending',
    accent: 'var(--cp-dark)',
  }
}

function MatchRing({ score, accent }) {
  const pct = Math.min(100, Math.max(0, Number(score) || 0))
  return (
    <div
      className="cp-match-ring"
      style={{ background: `conic-gradient(${accent} ${pct * 3.6}deg, var(--cp-border) 0deg)` }}
      aria-label={`${pct}% match`}
    >
      <div className="cp-match-ring-inner">
        <span className="cp-match-ring-value" style={{ color: accent }}>
          {pct}%
        </span>
        <span className="cp-match-ring-label">Match</span>
      </div>
    </div>
  )
}

function ApplicationTimeline({ app }) {
  const isPassed = deadlinePassed(app.deadline)
  const isScreening = app.status === 'pending' && isPassed

  const steps = [
    { key: 'applied', label: 'Applied', done: true, active: false },
    {
      key: 'deadline',
      label: isPassed ? 'Deadline passed' : 'Awaiting deadline',
      done: isPassed,
      active: !isPassed,
    },
    {
      key: 'screening',
      label: 'Screening',
      done: false,
      active: isScreening,
    },
    { key: 'result', label: 'Result', done: false, active: false },
  ]

  return (
    <div className="cp-timeline" role="list" aria-label="Application progress">
      {steps.map((step) => (
        <div
          key={step.key}
          role="listitem"
          className={`cp-timeline-step${step.done ? ' is-done' : ''}${step.active ? ' is-active' : ''}`}
        >
          <div className="cp-timeline-dot">{step.done ? '✓' : step.active ? '…' : ''}</div>
          <span className="cp-timeline-label">{step.label}</span>
        </div>
      ))}
    </div>
  )
}

function ApplicationDetail({ app }) {
  const [open, setOpen] = useState(false)
  const shortlisted = app.status === 'shortlisted'
  const matchedSkills = app.matched_skills
    ? String(app.matched_skills)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : []

  if (app.status === 'pending') return null

  return (
    <div>
      <button
        type="button"
        className="cp-app-detail-toggle"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        {open ? 'Hide screening details' : 'View screening details'}
        <IconChevronRight
          size={14}
          style={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }}
        />
      </button>
      {open && (
        <div className="cp-app-detail-panel">
          <div className={`cp-app-verdict ${shortlisted ? 'cp-app-verdict--success' : 'cp-app-verdict--fail'}`}>
            <div
              className="cp-app-verdict-title"
              style={{ color: shortlisted ? 'var(--cp-accent)' : 'var(--cp-danger)' }}
            >
              {shortlisted ? 'Shortlisted' : 'Not shortlisted'}
            </div>
            <p className="cp-app-verdict-sub">
              Overall match: <strong>{app.match_score ?? '—'}%</strong>
              {shortlisted
                ? ' — Your profile meets the role requirements.'
                : ' — The minimum required score is 45%.'}
            </p>
          </div>
          {app.match_score != null && (
            <div className="cp-score-bar">
              <div className="cp-score-bar-label">
                <span>Overall match</span>
                <span style={{ fontWeight: 700, color: shortlisted ? 'var(--cp-accent)' : 'var(--cp-danger)' }}>
                  {app.match_score}%
                </span>
              </div>
              <div className="cp-score-track">
                <div
                  className="cp-score-fill"
                  style={{
                    width: `${Math.min(100, app.match_score)}%`,
                    background: shortlisted ? 'var(--cp-accent)' : 'var(--cp-danger)',
                  }}
                />
              </div>
            </div>
          )}
          {matchedSkills.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8, color: 'var(--cp-text-muted)' }}>
                Matched skills
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {matchedSkills.map((s) => (
                  <span key={s} className="cp-skill cp-skill--match">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
          <p style={{ fontSize: 12, color: 'var(--cp-text-light)', marginTop: 14 }}>
            A detailed summary was sent to your email.
          </p>
        </div>
      )}
    </div>
  )
}

function ApplicationCard({ app }) {
  const cfg = statusConfig(app.status)
  const isPending = app.status === 'pending'
  const isDeadlinePassed = deadlinePassed(app.deadline)
  const timeLeft = !isDeadlinePassed ? timeUntilDeadline(app.deadline) : null

  // Live countdown ticker for pending applications
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!isPending || isDeadlinePassed) return
    const interval = setInterval(() => setTick(t => t + 1), 60000) // update every minute
    return () => clearInterval(interval)
  }, [isPending, isDeadlinePassed])

  const pendingLabel = isPending && isDeadlinePassed
    ? '⏳ Screening in progress — results will appear shortly'
    : isPending && timeLeft
      ? `🕐 ${timeLeft}`
      : null

  // Format deadline showing date + time
  const formatDeadline = (dl) => {
    if (!dl) return '—'
    const d = new Date(dl)
    return d.toLocaleString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    })
  }

  return (
    <article className={`cp-app-card ${cfg.cardClass}`}>
      <div className="cp-app-card-top">
        <div className="cp-app-card-body">
          <div className="cp-app-title-row">
            <h3 className="cp-app-title">{app.job_title}</h3>
            <span className={`badge ${cfg.badgeClass}`}>
              {isPending && isDeadlinePassed ? 'Screening' : cfg.label}
            </span>
          </div>
          <div className="cp-app-meta">
            {app.location && (
              <span className="cp-app-meta-item">
                <IconMapPin size={15} />
                {app.location}
              </span>
            )}
            <span className="cp-app-meta-item">
              <IconCalendar size={15} />
              Applied {app.created_at?.split('T')[0] || '—'}
            </span>
            {app.deadline && (
              <span className="cp-app-meta-item">
                <IconClock size={15} />
                Deadline: {formatDeadline(app.deadline)}
              </span>
            )}
          </div>
          {pendingLabel && (
            <div className={`cp-deadline-status ${isDeadlinePassed ? 'cp-deadline-status--screening' : 'cp-deadline-status--waiting'}`}>
              {pendingLabel}
            </div>
          )}
          {isPending ? <ApplicationTimeline app={app} /> : <ApplicationDetail app={app} />}
        </div>
        {!isPending && app.match_score != null && <MatchRing score={app.match_score} accent={cfg.accent} />}
      </div>
    </article>
  )
}

export default function MyApplications() {
  const navigate = useNavigate()
  const [apps, setApps] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [lastRefresh, setLastRefresh] = useState(null)
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('newest')
  const [search, setSearch] = useState('')

  const fetchApps = async (silent = false) => {
    if (silent) setRefreshing(true)
    else setLoading(true)
    try {
      const data = await getMyApplications()
      setApps(data)
      setLastRefresh(new Date())
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchApps()
  }, [])

  useEffect(() => {
    const getInterval = () => {
      const now = new Date()
      const hasOverduePending = apps.some(
        (a) => a.status === 'pending' && a.deadline && new Date(a.deadline) < now
      )
      // Refresh every 3s when screening is in progress, 15s otherwise
      return hasOverduePending ? 3_000 : 15_000
    }

    const timerRef = { current: null }
    const schedule = () => {
      const delay = getInterval()
      return setTimeout(async () => {
        await fetchApps(true)
        timerRef.current = schedule()
      }, delay)
    }
    timerRef.current = schedule()
    return () => clearTimeout(timerRef.current)
  }, [apps])

  const counts = useMemo(
    () => ({
      all: apps.length,
      shortlisted: apps.filter((a) => a.status === 'shortlisted').length,
      not_shortlisted: apps.filter((a) => a.status === 'not_shortlisted').length,
      pending: apps.filter((a) => a.status === 'pending').length,
    }),
    [apps]
  )

  const filteredApps = useMemo(() => {
    let list = [...apps]
    if (filter !== 'all') list = list.filter((a) => a.status === filter)
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(
        (a) =>
          a.job_title?.toLowerCase().includes(q) ||
          a.location?.toLowerCase().includes(q)
      )
    }
    list.sort((a, b) => {
      if (sort === 'oldest') return new Date(a.created_at) - new Date(b.created_at)
      if (sort === 'match_desc') return (b.match_score || 0) - (a.match_score || 0)
      if (sort === 'match_asc') return (a.match_score || 0) - (b.match_score || 0)
      return new Date(b.created_at) - new Date(a.created_at)
    })
    return list
  }, [apps, filter, search, sort])

  const statCards = [
    {
      id: 'all',
      label: 'Total applications',
      value: counts.all,
      icon: IconFileText,
      className: 'stat-icon--applicants cp-stat-total',
    },
    {
      id: 'shortlisted',
      label: 'Shortlisted',
      value: counts.shortlisted,
      icon: IconCheckCircle,
      className: 'stat-icon--shortlisted',
    },
    {
      id: 'not_shortlisted',
      label: 'Not shortlisted',
      value: counts.not_shortlisted,
      icon: IconXCircle,
      className: 'stat-icon--rejected',
    },
    {
      id: 'pending',
      label: 'Pending review',
      value: counts.pending,
      icon: IconClock,
      className: 'stat-icon--pending',
    },
  ]

  return (
    <div className="cp-apps-page">
      <header className="cp-apps-header">
        <div className="cp-page-header" style={{ marginBottom: 0 }}>
          <h1>My applications</h1>
          <p>Track every role you applied for, filter by status, and view screening results.</p>
        </div>
        <div className="cp-apps-header-actions">
          {lastRefresh && (
            <span className="cp-apps-updated">Updated {lastRefresh.toLocaleTimeString()}</span>
          )}
          <button
            type="button"
            className="cp-btn-sm cp-btn-sm--outline"
            onClick={() => fetchApps(true)}
            disabled={refreshing}
          >
            <span className={refreshing ? 'cp-spin' : ''} style={{ display: 'inline-flex' }}>
              <IconClock size={16} />
            </span>
            Refresh
          </button>
        </div>
      </header>

      <div className="stats-grid" style={{ marginBottom: 24 }}>
        {statCards.map((s) => {
          const Icon = s.icon
          return (
            <button
              key={s.id}
              type="button"
              className={`stat-card cp-stat-card--clickable${filter === s.id ? ' is-active' : ''} ${s.className || ''}`}
              onClick={() => setFilter(s.id)}
            >
              <div className={`stat-icon ${s.className}`}>
                <Icon size={22} />
              </div>
              <div className="stat-info">
                <span className="stat-value">{s.value}</span>
                <span className="stat-label">{s.label}</span>
              </div>
            </button>
          )
        })}
      </div>

      <div className="cp-apps-toolbar">
        <div className="search-wrap" style={{ flex: 1, minWidth: 180 }}>
          <IconSearch size={18} />
          <input
            className="search-input"
            placeholder="Search by job or location"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="filter-select cp-apps-sort" value={sort} onChange={(e) => setSort(e.target.value)}>
          {SORT_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="cp-skeleton-list">
          {[1, 2, 3].map((n) => (
            <div key={n} className="cp-skeleton-card" />
          ))}
        </div>
      ) : apps.length === 0 ? (
        <div className="cp-empty-apps">
          <div className="cp-empty-apps-icon">
            <IconBriefcase size={28} />
          </div>
          <h3>No applications yet</h3>
          <p>Browse open roles and apply with your profile. Your status will appear here after you apply.</p>
          <button type="button" className="cp-btn-primary" onClick={() => navigate('/candidate/all-jobs')}>
            Browse jobs
            <IconChevronRight size={16} />
          </button>
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="cp-empty-apps">
          <div className="cp-empty-apps-icon">
            <IconSearch size={28} />
          </div>
          <h3>No matches</h3>
          <p>Try a different filter or search term.</p>
          <button
            type="button"
            className="cp-btn-sm cp-btn-sm--outline"
            onClick={() => {
              setFilter('all')
              setSearch('')
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="cp-apps-list">
          {filteredApps.map((app, i) => (
            <ApplicationCard key={app.id} app={app} />
          ))}
        </div>
      )}
    </div>
  )
}
