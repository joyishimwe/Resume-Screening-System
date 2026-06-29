import { useState, useEffect, useRef } from 'react'

const token = () => localStorage.getItem('irs_token')

function StatCard({ icon, label, value, color }) {
  return (
    <div style={{
      background: '#fff', borderRadius: 'var(--radius-lg)',
      padding: '18px 20px', border: '1px solid var(--border)',
      boxShadow: 'var(--shadow-sm)',
      display: 'flex', alignItems: 'center', gap: 14,
    }}>
      <div style={{
        width: 48, height: 48, borderRadius: 12, flexShrink: 0,
        background: color + '18', color,
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22,
      }}>{icon}</div>
      <div>
        <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--text)', lineHeight: 1 }}>{value ?? '—'}</div>
        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 3, fontWeight: 500 }}>{label}</div>
      </div>
    </div>
  )
}

const LINE_STYLE = {
  info:    { color: '#c7d2fe', icon: 'i' },
  log:     { color: '#94a3b8', icon: '·' },
  warn:    { color: '#fcd34d', icon: '!' },
  error:   { color: '#fca5a5', icon: 'x' },
  success: { color: '#6ee7b7', icon: 'ok' },
}

export default function RetrainModel() {
  const [status,    setStatus]    = useState(null)   // current model metadata
  const [running,   setRunning]   = useState(false)
  const [logs,      setLogs]      = useState([])
  const [result,    setResult]    = useState(null)   // final accuracy after retrain
  const [error,     setError]     = useState('')
  const logsEndRef = useRef(null)

  // Load current model status on mount
  useEffect(() => {
    fetch('/api/retrain/status', { headers: { Authorization: `Bearer ${token()}` } })
      .then(r => r.json())
      .then(d => { if (!d.message) setStatus(d) })
      .catch(() => {})
  }, [])

  // Auto-scroll logs
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logs])

  const startRetrain = () => {
    setRunning(true)
    setLogs([])
    setResult(null)
    setError('')

    const es = new EventSource(`/api/retrain?_t=${Date.now()}`, {
      // EventSource doesn't support custom headers — use fetch with ReadableStream instead
    })
    es.close() // close immediately, use fetch below

    // Use fetch + ReadableStream for SSE with auth header
    fetch('/api/retrain', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token()}` },
    }).then(async (res) => {
      if (!res.ok) {
        const d = await res.json()
        setError(d.message || 'Request failed')
        setRunning(false)
        return
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const parts = buffer.split('\n\n')
        buffer = parts.pop() // keep incomplete chunk

        for (const part of parts) {
          const line = part.replace(/^data: /, '').trim()
          if (!line) continue
          try {
            const evt = JSON.parse(line)
            setLogs(prev => [...prev, evt])
            if (evt.type === 'success') {
              setResult(evt)
              // Refresh status
              fetch('/api/retrain/status', { headers: { Authorization: `Bearer ${token()}` } })
                .then(r => r.json())
                .then(d => { if (!d.message) setStatus(d) })
                .catch(() => {})
            }
          } catch {}
        }
      }
      setRunning(false)
    }).catch(err => {
      setError(err.message)
      setRunning(false)
    })
  }

  return (
    <div>
      <p className="welcome-text">
        Retrain the Random Forest model on the latest dataset and hot-reload it into the ML API — no restart required.
        After retraining, screening and job matching use skills, education, field of study, experience, and the ML score when the application deadline passes.
      </p>

      {/* Current model stats */}
      {status && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 28 }}>
          <StatCard icon="Acc" label="Accuracy"      value={`${status.accuracy}%`}  color="#e85d4c" />
          <StatCard icon="CV" label="5-fold CV"      value={`${status.cv_mean}%`}   color="#10b981" />
          <StatCard icon="Tr" label="Trees"          value={status.n_estimators}    color="#f59e0b" />
          <StatCard icon="Feat" label="TF-IDF Features" value={status.n_features?.toLocaleString()} color="#0ea5e9" />
        </div>
      )}

      {!status && (
        <div style={{ background: 'var(--danger-light)', border: '1px solid #fca5a5', borderRadius: 'var(--radius)', padding: '12px 16px', marginBottom: 20, fontSize: 14, color: '#dc2626', fontWeight: 600 }}>
          ML API is offline. Start it first: <code style={{ background: '#fee2e2', padding: '2px 6px', borderRadius: 4 }}>cd ml && python app.py</code>
        </div>
      )}

      {/* Trained roles */}
      {status?.roles && (
        <div style={{ display: 'flex', gap: 10, marginBottom: 24, flexWrap: 'wrap' }}>
          {status.roles.map(r => (
            <span key={r} style={{ background: 'var(--primary-light)', color: 'var(--primary-dark)', borderRadius: 20, padding: '5px 14px', fontSize: 13, fontWeight: 700 }}>
              {r}
            </span>
          ))}
        </div>
      )}

      {/* Retrain card */}
      <div className="section-card" style={{ marginBottom: 22 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20, flexWrap: 'wrap' }}>
          <div style={{ flex: 1 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Retrain Model</h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.7, fontWeight: 500, marginBottom: 0 }}>
              Runs <code style={{ background: 'var(--bg)', padding: '1px 6px', borderRadius: 4, fontSize: 12 }}>python train.py</code> on the full 2100-row dataset,
              saves new model files to <code style={{ background: 'var(--bg)', padding: '1px 6px', borderRadius: 4, fontSize: 12 }}>ml/models/</code>,
              then calls <code style={{ background: 'var(--bg)', padding: '1px 6px', borderRadius: 4, fontSize: 12 }}>POST /reload</code> on the ML API to swap in the new models instantly.
            </p>
          </div>
          <button
            onClick={startRetrain}
            disabled={running || !status}
            className="btn-submit"
            style={{ minWidth: 180, height: 44, display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}
          >
            {running ? (
              <>Training...</>
            ) : (
              <>Start Retraining</>
            )}
          </button>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginTop: 16 }}>{error}</div>
        )}
      </div>

      {/* Live log terminal */}
      {logs.length > 0 && (
        <div style={{
          background: '#0f172a', borderRadius: 'var(--radius-lg)',
          padding: '20px 24px', fontFamily: 'Consolas, "Courier New", monospace',
          fontSize: 13, lineHeight: 1.7, maxHeight: 480, overflowY: 'auto',
          border: '1px solid #1e293b', boxShadow: 'var(--shadow)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid #1e293b' }}>
            <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#ef4444' }} />
            <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#f59e0b' }} />
            <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#10b981' }} />
            <span style={{ color: '#475569', fontSize: 12, marginLeft: 8 }}>train.py — output</span>
            {running && <span style={{ marginLeft: 'auto', color: '#6ee7b7', fontSize: 12, animation: 'pulse 1.5s ease-in-out infinite' }}>● running</span>}
          </div>

          {logs.map((evt, i) => {
            const style = LINE_STYLE[evt.type] || LINE_STYLE.log
            return (
              <div key={i} style={{ color: style.color, marginBottom: 2, display: 'flex', gap: 8 }}>
                <span style={{ opacity: 0.5, userSelect: 'none', minWidth: 20 }}>{style.icon}</span>
                <span>{evt.message}</span>
              </div>
            )
          })}
          <div ref={logsEndRef} />
        </div>
      )}

      {/* Success result */}
      {result && (
        <div style={{
          marginTop: 20,
          background: 'linear-gradient(135deg, #059669, #10b981)',
          borderRadius: 'var(--radius-lg)', padding: '24px 28px',
          color: '#fff', display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap',
          boxShadow: '0 8px 24px rgba(16,185,129,0.35)',
        }}>
          <div style={{ fontSize: 36, fontWeight: 800, color: '#10b981' }}>Done</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 6 }}>Retraining Complete!</div>
            <div style={{ fontSize: 14, opacity: 0.9 }}>
              New model is live. Accuracy: <strong>{result.accuracy}%</strong> · 5-fold CV: <strong>{result.cv_mean}%</strong> · Features: <strong>{result.n_features?.toLocaleString()}</strong>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 16 }}>
            {result.roles?.map(r => (
              <div key={r} style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 13, fontWeight: 700, background: 'rgba(255,255,255,0.2)', borderRadius: 20, padding: '4px 12px' }}>{r}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin  { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.4; } }
      `}</style>
    </div>
  )
}
