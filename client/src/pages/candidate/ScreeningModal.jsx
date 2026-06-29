function ScoreBar({ label, pct, color }) {
  if (pct === null || pct === undefined) return null
  return (
    <div className="cp-score-bar">
      <div className="cp-score-bar-label">
        <span>{label}</span>
        <span style={{ fontWeight: 700, color }}>{pct}%</span>
      </div>
      <div className="cp-score-track">
        <div className="cp-score-fill" style={{ width: `${Math.min(100, pct)}%`, background: color }} />
      </div>
    </div>
  )
}

export default function ScreeningModal({ result, jobTitle, deadline, onClose }) {
  if (!result) return null

  const { status, no_cv } = result

  if (status === 'pending' || !result.screened) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal cp-modal-panel" onClick={(e) => e.stopPropagation()}>
          <div className="cp-modal-header cp-modal-header--pending">
            <h3>Application submitted</h3>
            <p>{jobTitle}</p>
          </div>
          <div className="cp-modal-body">
            {no_cv && (
              <div className="cp-alert-warn">
                <strong>No CV uploaded.</strong> Upload your CV from Profile to improve your chances.
              </div>
            )}
            <p style={{ fontSize: 14, color: 'var(--cp-text-muted)', lineHeight: 1.6, marginBottom: 16 }}>
              Your application is pending review. Screening runs after the job deadline
              {deadline && (
                <>
                  {' '}
                  (<strong>{deadline.split('T')[0]}</strong>)
                </>
              )}
              . You will receive an email with the result.
            </p>
            <button type="button" className="cp-btn-sm cp-btn-sm--primary" style={{ width: '100%' }} onClick={onClose}>
              OK
            </button>
          </div>
        </div>
      </div>
    )
  }

  const {
    shortlisted,
    match_score,
    skill_score,
    education_score,
    experience_score,
    ml_score,
    matched_skills,
    missing_skills,
  } = result
  const headerClass = shortlisted ? 'cp-modal-header--success' : 'cp-modal-header--fail'

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal cp-modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className={`cp-modal-header ${headerClass}`}>
          <h3>{shortlisted ? 'You are shortlisted' : 'Application reviewed'}</h3>
          <p>{jobTitle}</p>
        </div>
        <div className="cp-modal-body">
          {no_cv ? (
            <div className="cp-alert-warn" style={{ marginBottom: 16 }}>
              <strong>No CV uploaded.</strong> Upload your CV from Profile for a full screening result.
            </div>
          ) : (
            <>
              <div
                style={{
                  background: shortlisted ? 'var(--cp-accent-soft)' : 'var(--cp-danger-bg)',
                  borderLeft: `4px solid ${shortlisted ? 'var(--cp-accent)' : 'var(--cp-danger)'}`,
                  borderRadius: 8,
                  padding: '12px 16px',
                  marginBottom: 14,
                }}
              >
                <div style={{ fontSize: 15, fontWeight: 700, color: shortlisted ? 'var(--cp-accent)' : 'var(--cp-danger)' }}>
                  {shortlisted ? 'Shortlisted' : 'Not shortlisted'}
                </div>
                <p style={{ fontSize: 13, color: 'var(--cp-text-muted)', marginTop: 4 }}>
                  Overall match: <strong>{match_score}%</strong>
                  {shortlisted ? ' — Your profile meets the requirements.' : ' — Minimum required score is 45%.'}
                </p>
              </div>

              <div style={{ marginBottom: 14 }}>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    marginBottom: 10,
                    color: 'var(--cp-text-muted)',
                  }}
                >
                  Score breakdown
                </div>
                <ScoreBar label="Skill match (50%)" pct={skill_score} color="var(--cp-accent)" />
                <ScoreBar label="Education (20%)" pct={education_score} color="var(--cp-dark)" />
                <ScoreBar label="Experience (20%)" pct={experience_score} color="var(--cp-warning)" />
                {ml_score != null && <ScoreBar label="Model score (10%)" pct={ml_score} color="var(--cp-dark)" />}
              </div>

              {matched_skills?.length > 0 && (
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Matched skills</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {matched_skills.map((s) => (
                      <span key={s} className="cp-skill cp-skill--match">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {missing_skills?.length > 0 && (
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Missing skills</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {missing_skills.map((s) => (
                      <span key={s} className="cp-tag cp-tag--warn">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <p style={{ fontSize: 12, color: 'var(--cp-text-light)', marginTop: 8 }}>
                A detailed result was sent to your email.
              </p>
            </>
          )}

          <button
            type="button"
            className="cp-btn-sm cp-btn-sm--primary"
            style={{ width: '100%', marginTop: 14 }}
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
