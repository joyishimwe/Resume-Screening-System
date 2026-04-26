import { useState, useEffect } from 'react'
import { getApplications, getJobs, verifyApplication, getMLStatus } from '../../api'

function ConfidenceBar({ label, value, color, max = 100 }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{label}</span>
        <span style={{ fontSize: 13, fontWeight: 800, color }}>{value}%</span>
      </div>
      <div style={{ height: 8, background: 'var(--bg)', borderRadius: 4, overflow: 'hidden' }}>
        <div style={{
          height: '100%', width: `${(value / max) * 100}%`,
          background: color, borderRadius: 4,
          transition: 'width 0.6s cubic-bezier(0.4,0,0.2,1)',
        }} />
      </div>
    </div>
  )
}

function SkillTag({ skill, matched }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      background: matched ? 'var(--secondary-light)' : 'var(--danger-light)',
      color:      matched ? 'var(--secondary-dark)'  : '#dc2626',
      border:     `1px solid ${matched ? '#a7f3d0' : '#fca5a5'}`,
      borderRadius: 20, padding: '4px 12px',
      fontSize: 12, fontWeight: 700,
    }}>
      {matched ? '✓' : '✗'} {skill}
    </span>
  )
}

function VerdictBanner({ shortlisted, matchScore }) {
  const bg    = shortlisted ? 'linear-gradient(135deg, #059669, #10b981)' : 'linear-gradient(135deg, #dc2626, #ef4444)'
  const icon  = shortlisted ? '🏆' : '❌'
  const label = shortlisted ? 'SHORTLISTED' : 'NOT SHORTLISTED'
  return (
    <div style={{
      background: bg, borderRadius: 'var(--radius-lg)',
      padding: '24px 28px', color: '#fff',
      display: 'flex', alignItems: 'center', gap: 20,
      boxShadow: shortlisted ? '0 8px 24px rgba(16,185,129,0.35)' : '0 8px 24px rgba(239,68,68,0.35)',
    }}>
      <div style={{ fontSize: 48 }}>{icon}</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: 1 }}>{label}</div>
        <div style={{ fontSize: 14, opacity: 0.85, marginTop: 4 }}>
          AI model confidence: <strong>{matchScore}%</strong>
        </div>
      </div>
      <div style={{
        background: 'rgba(255,255,255,0.2)', borderRadius: 'var(--radius-lg)',
        padding: '12px 20px', textAlign: 'center',
      }}>
        <div style={{ fontSize: 36, fontWeight: 900, lineHeight: 1 }}>{matchScore}%</div>
        <div style={{ fontSize: 11, opacity: 0.8, textTransform: 'uppercase', letterSpacing: 0.5 }}>Match Score</div>
      </div>
    </div>
  )
}

export default function ModelVerification() {
  const [apps,      setApps]      = useState([])
  const [jobs,      setJobs]      = useState([])
  const [mlStatus,  setMlStatus]  = useState(null)
  const [loading,   setLoading]   = useState(true)
  const [selectedApp, setSelectedApp] = useState('')
  const [jobFilter,   setJobFilter]   = useState('all')
  const [verifying,   setVerifying]   = useState(false)
  const [result,      setResult]      = useState(null)
  const [error,       setError]       = useState('')

  useEffect(() => {
    Promise.all([getApplications(), getJobs(), getMLStatus().catch(() => null)])
      .then(([a, j, ml]) => { setApps(a); setJobs(j); setMlStatus(ml) })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const filteredApps = apps.filter(a => {
    if (jobFilter !== 'all' && String(a.job_id) !== jobFilter) return false
    return true
  })

  const handleVerify = async () => {
    if (!selectedApp) return
    setVerifying(true); setResult(null); setError('')
    try {
      const data = await verifyApplication(selectedApp)
      setResult(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setVerifying(false)
    }
  }

  const selectedAppData = apps.find(a => String(a.id) === String(selectedApp))

  return (
    <div>
      <p className="welcome-text">
        Verify how the AI model evaluates a specific CV against a job posting — see skill matching, role prediction, and shortlisting confidence.
      </p>

      {/* ── ML Status ── */}
      {mlStatus && (
        <div style={{
          background: 'linear-gradient(135deg, #0f172a, #1e1b4b)',
          borderRadius: 'var(--radius-lg)', padding: '16px 22px',
          marginBottom: 24, display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'center',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#10b981', boxShadow: '0 0 8px #10b981' }} />
            <span style={{ color: '#c7d2fe', fontSize: 13, fontWeight: 700 }}>ML API Online</span>
          </div>
          {[
            { label: 'Algorithm',  value: mlStatus.model },
            { label: 'Accuracy',   value: `${mlStatus.accuracy}%` },
            { label: '5-fold CV',  value: `${mlStatus.cv_mean}% ± ${mlStatus.cv_std}%` },
            { label: 'Features',   value: mlStatus.n_features?.toLocaleString() },
            { label: 'Trees',      value: mlStatus.n_estimators },
          ].map(s => (
            <div key={s.label} style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#fff' }}>{s.value}</div>
              <div style={{ fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5 }}>{s.label}</div>
            </div>
          ))}
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            {mlStatus.roles?.map(r => (
              <span key={r} style={{ background: 'rgba(99,102,241,0.2)', color: '#c7d2fe', borderRadius: 20, padding: '3px 10px', fontSize: 11, fontWeight: 700 }}>{r}</span>
            ))}
          </div>
        </div>
      )}

      {!mlStatus && !loading && (
        <div style={{ background: 'var(--danger-light)', border: '1px solid #fca5a5', borderRadius: 'var(--radius)', padding: '12px 16px', marginBottom: 20, fontSize: 14, color: '#dc2626', fontWeight: 600 }}>
          ⚠️ ML API is offline. Start it with: <code style={{ background: '#fee2e2', padding: '2px 6px', borderRadius: 4 }}>cd ml && python app.py</code>
        </div>
      )}

      {/* ── Selector ── */}
      <div className="section-card" style={{ marginBottom: 22 }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16, color: 'var(--text)' }}>Select Application to Verify</h3>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ minWidth: 180 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 }}>Filter by Job</label>
            <select value={jobFilter} onChange={e => { setJobFilter(e.target.value); setSelectedApp('') }} className="filter-select" style={{ width: '100%' }}>
              <option value="all">All Jobs</option>
              {jobs.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}
            </select>
          </div>
          <div style={{ flex: 1, minWidth: 260 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 }}>Application</label>
            <select value={selectedApp} onChange={e => { setSelectedApp(e.target.value); setResult(null); setError('') }} className="filter-select" style={{ width: '100%' }}>
              <option value="">— Select a candidate application —</option>
              {filteredApps.map(a => (
                <option key={a.id} value={a.id}>
                  #{a.id} · {a.full_name} → {a.job_title} [{a.status}]
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={handleVerify}
            disabled={!selectedApp || verifying || !mlStatus}
            className="btn-submit"
            style={{ height: 42, display: 'flex', alignItems: 'center', gap: 8, minWidth: 160 }}
          >
            {verifying ? (
              <><span style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }}>⏳</span> Verifying...</>
            ) : (
              <><span>🔬</span> Run Verification</>
            )}
          </button>
        </div>

        {/* Selected app preview */}
        {selectedAppData && (
          <div style={{ marginTop: 16, padding: '12px 16px', background: 'var(--bg)', borderRadius: 'var(--radius)', display: 'flex', gap: 20, flexWrap: 'wrap', fontSize: 13 }}>
            <span><strong>Candidate:</strong> {selectedAppData.full_name}</span>
            <span><strong>Email:</strong> {selectedAppData.email}</span>
            <span><strong>Job:</strong> {selectedAppData.job_title}</span>
            <span><strong>Applied:</strong> {selectedAppData.created_at?.split('T')[0]}</span>
            <span>
              <strong>Current Status:</strong>{' '}
              <span className={`badge ${selectedAppData.status === 'shortlisted' ? 'badge-success' : selectedAppData.status === 'not_shortlisted' ? 'badge-danger' : 'badge-pending'}`}>
                {selectedAppData.status}
              </span>
            </span>
          </div>
        )}
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 20 }}>⚠️ {error}</div>
      )}

      {/* ── Results ── */}
      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* Verdict banner */}
          <VerdictBanner shortlisted={result.shortlisted} matchScore={result.match_score} />

          {/* DB vs Model comparison */}
          {result.db_status && result.db_status !== 'pending' && (
            <div style={{
              background: result.db_status === (result.shortlisted ? 'shortlisted' : 'not_shortlisted') ? 'var(--secondary-light)' : 'var(--warning-light)',
              border: `1px solid ${result.db_status === (result.shortlisted ? 'shortlisted' : 'not_shortlisted') ? '#a7f3d0' : '#fcd34d'}`,
              borderRadius: 'var(--radius)', padding: '12px 16px', fontSize: 14, fontWeight: 600,
              color: result.db_status === (result.shortlisted ? 'shortlisted' : 'not_shortlisted') ? 'var(--secondary-dark)' : '#d97706',
            }}>
              {result.db_status === (result.shortlisted ? 'shortlisted' : 'not_shortlisted')
                ? `✅ Model agrees with stored decision: ${result.db_status} (DB score: ${result.db_match_score}%)`
                : `⚠️ Model disagrees with stored decision. DB: ${result.db_status} (${result.db_match_score}%) vs Model: ${result.shortlisted ? 'shortlisted' : 'not_shortlisted'} (${result.match_score}%)`
              }
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>

            {/* Role prediction */}
            <div className="section-card">
              <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>Role Prediction</h3>
              <div style={{ marginBottom: 12 }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>PREDICTED ROLE</span>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--primary)', marginTop: 4 }}>{result.predicted_role}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  Target role used: <strong>{result.target_role_used}</strong>
                </div>
              </div>
              <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 14 }}>
                {Object.entries(result.all_role_scores || {})
                  .sort((a, b) => b[1] - a[1])
                  .map(([role, score]) => (
                    <ConfidenceBar
                      key={role}
                      label={role}
                      value={score}
                      color={role === result.predicted_role ? 'var(--primary)' : '#94a3b8'}
                    />
                  ))}
              </div>
            </div>

            {/* Shortlisting confidence */}
            <div className="section-card">
              <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>Shortlisting Confidence</h3>
              <div style={{ marginBottom: 16 }}>
                <ConfidenceBar
                  label="Shortlisted probability"
                  value={result.shortlist_proba?.shortlisted_prob ?? result.match_score}
                  color="var(--secondary)"
                />
                <ConfidenceBar
                  label="Not shortlisted probability"
                  value={result.shortlist_proba?.not_shortlisted_prob ?? (100 - result.match_score)}
                  color="var(--danger)"
                />
              </div>
              <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 14 }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 8 }}>DECISION FACTORS</div>
                {result.verdict_reasons?.map((r, i) => (
                  <div key={i} style={{ fontSize: 13, color: 'var(--text)', marginBottom: 6, display: 'flex', gap: 8 }}>
                    <span style={{ color: 'var(--primary)', fontWeight: 700 }}>→</span>
                    <span>{r}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Skill analysis */}
          <div className="section-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700 }}>Skill Analysis</h3>
              <div style={{ display: 'flex', gap: 10 }}>
                <span style={{ background: 'var(--secondary-light)', color: 'var(--secondary-dark)', borderRadius: 20, padding: '4px 12px', fontSize: 12, fontWeight: 700 }}>
                  ✓ {result.skill_analysis?.matched?.length || 0} matched
                </span>
                <span style={{ background: 'var(--danger-light)', color: '#dc2626', borderRadius: 20, padding: '4px 12px', fontSize: 12, fontWeight: 700 }}>
                  ✗ {result.skill_analysis?.missing?.length || 0} missing
                </span>
                <span style={{ background: 'var(--primary-light)', color: 'var(--primary-dark)', borderRadius: 20, padding: '4px 12px', fontSize: 12, fontWeight: 700 }}>
                  {result.skill_analysis?.match_percent || 0}% match
                </span>
              </div>
            </div>

            {/* Match bar */}
            <div style={{ marginBottom: 20 }}>
              <ConfidenceBar
                label={`Skill match: ${result.skill_analysis?.matched?.length || 0} / ${result.skill_analysis?.required?.length || 0} required skills`}
                value={result.skill_analysis?.match_percent || 0}
                color={result.skill_analysis?.match_percent >= 70 ? 'var(--secondary)' : result.skill_analysis?.match_percent >= 40 ? 'var(--warning)' : 'var(--danger)'}
              />
            </div>

            {/* Required skills */}
            {result.skill_analysis?.required?.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>Required Skills</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {result.skill_analysis.required.map(s => (
                    <SkillTag key={s} skill={s} matched={result.skill_analysis.matched.includes(s)} />
                  ))}
                </div>
              </div>
            )}

            {/* Extracted skills from CV */}
            {result.skill_analysis?.extracted?.length > 0 && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>Skills Extracted from CV</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {result.skill_analysis.extracted.map(s => (
                    <span key={s} style={{ background: 'var(--primary-light)', color: 'var(--primary-dark)', borderRadius: 20, padding: '3px 10px', fontSize: 12, fontWeight: 600 }}>{s}</span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* TF-IDF top terms */}
          {result.top_tfidf_terms?.length > 0 && (
            <div className="section-card">
              <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>Top TF-IDF Terms</h3>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16, fontWeight: 500 }}>
                The most influential terms from this CV that the model used for classification.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
                {result.top_tfidf_terms.map((t, i) => (
                  <div key={t.term} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: 'var(--bg)', borderRadius: 'var(--radius)' }}>
                    <span style={{ fontSize: 11, color: 'var(--text-light)', fontWeight: 700, minWidth: 20 }}>#{i + 1}</span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', flex: 1 }}>{t.term}</span>
                    <span style={{ fontSize: 11, color: 'var(--primary)', fontWeight: 700 }}>{t.weight.toFixed(3)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Model info */}
          <div className="section-card">
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>Model Information</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
              {Object.entries(result.model_info || {}).filter(([k]) => k !== 'roles_trained').map(([k, v]) => (
                <div key={k} style={{ background: 'var(--bg)', borderRadius: 'var(--radius)', padding: '12px 14px' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>
                    {k.replace(/_/g, ' ')}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>{String(v)}</div>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
