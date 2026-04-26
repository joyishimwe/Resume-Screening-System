import { useState, useEffect } from 'react'
import { uploadResume, getResumeStatus, getExtractedResume, updateCandidateProfile } from '../../api'
import './Candidate.css'

const EDU_OPTIONS = [
  { value: '',           label: 'Select education level' },
  { value: 'high_school',label: 'High School' },
  { value: 'diploma',    label: 'Diploma / Associate' },
  { value: 'bachelor',   label: "Bachelor's Degree" },
  { value: 'master',     label: "Master's Degree" },
  { value: 'phd',        label: 'PhD' },
]

const EDU_LABEL = { high_school: 'High School', diploma: 'Diploma', bachelor: "Bachelor's Degree", master: "Master's Degree", phd: 'PhD' }

const emptyProfile = { full_name: '', phone: '', gender: '', address: '', education: '', skills: '', experience: '' }

export default function CandidateProfile() {
  const stored = JSON.parse(localStorage.getItem('irs_user') || '{}')

  // CV upload state
  const [status,   setStatus]   = useState(null)
  const [file,     setFile]     = useState(null)
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [uploadMsg, setUploadMsg] = useState('')
  const [uploadErr, setUploadErr] = useState('')

  // Extracted / profile form state
  const [profile,       setProfile]       = useState(emptyProfile)
  const [extracted,     setExtracted]     = useState(null)   // raw extracted object
  const [showExtracted, setShowExtracted] = useState(false)  // show the review panel
  const [autoApplied,   setAutoApplied]   = useState([])
  const [saving,        setSaving]        = useState(false)
  const [saveSuccess,   setSaveSuccess]   = useState(false)
  const [saveError,     setSaveError]     = useState('')

  // Load current CV status + existing profile on mount
  useEffect(() => {
    getResumeStatus().then(setStatus).catch(console.error)
    // Pre-fill form with existing profile data
    setProfile({
      full_name:  stored.full_name || stored.name || '',
      phone:      stored.phone      || '',
      gender:     stored.gender     || '',
      address:    stored.address    || '',
      education:  stored.education  || '',
      skills:     Array.isArray(stored.skills) ? stored.skills.join(', ') : (stored.skills || ''),
      experience: stored.experience != null ? String(stored.experience) : '',
    })
  }, [])

  const handleFile = (f) => {
    const allowed = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
    if (!allowed.includes(f.type)) { setUploadErr('Only PDF, DOC, or DOCX files are allowed.'); return }
    if (f.size > 5 * 1024 * 1024) { setUploadErr('File must be under 5MB.'); return }
    setFile(f); setUploadErr('')
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!file) { setUploadErr('Please select a file.'); return }
    setUploading(true); setUploadErr(''); setUploadMsg('')
    try {
      const res = await uploadResume(file)
      setStatus({ has_resume: true, resume_path: res.resume_path })
      setAutoApplied(res.auto_applied || [])
      setFile(null)

      // If server returned extracted data, pre-fill the form
      if (res.extracted) {
        const ext = res.extracted
        setExtracted(ext)
        setProfile(prev => ({
          full_name:  ext.full_name  || prev.full_name,
          phone:      ext.phone      || prev.phone,
          gender:     prev.gender,
          address:    prev.address,
          education:  ext.education  || prev.education,
          skills:     ext.skills     || prev.skills,
          experience: ext.experience ? String(ext.experience) : prev.experience,
        }))
        setShowExtracted(true)
        setUploadMsg('CV uploaded! We extracted your info below — review and save.')
      } else {
        // PDF had no extractable text — try fetching from server
        try {
          const extRes = await getExtractedResume()
          if (extRes.has_text && extRes.extracted) {
            const ext = extRes.extracted
            setExtracted(ext)
            setProfile(prev => ({
              full_name:  ext.full_name  || prev.full_name,
              phone:      ext.phone      || prev.phone,
              gender:     prev.gender,
              address:    prev.address,
              education:  ext.education  || prev.education,
              skills:     ext.skills     || prev.skills,
              experience: ext.experience ? String(ext.experience) : prev.experience,
            }))
            setShowExtracted(true)
            setUploadMsg('CV uploaded! We extracted your info below — review and save.')
          } else {
            setUploadMsg('CV uploaded successfully! Fill in your profile details below.')
            setShowExtracted(true)
          }
        } catch {
          setUploadMsg('CV uploaded successfully! Fill in your profile details below.')
          setShowExtracted(true)
        }
      }

      localStorage.setItem('irs_user', JSON.stringify({ ...stored, has_resume: true }))
    } catch (err) {
      setUploadErr(err.message)
    } finally {
      setUploading(false)
    }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setSaving(true); setSaveError(''); setSaveSuccess(false)
    try {
      await updateCandidateProfile({
        full_name:  profile.full_name,
        phone:      profile.phone,
        gender:     profile.gender,
        address:    profile.address,
        education:  profile.education,
        skills:     profile.skills,
        experience: parseInt(profile.experience) || 0,
      })
      // Update localStorage
      const updated = {
        ...stored,
        full_name:  profile.full_name,
        name:       profile.full_name,
        phone:      profile.phone,
        gender:     profile.gender,
        address:    profile.address,
        education:  profile.education,
        skills:     profile.skills.split(',').map(s => s.trim().toLowerCase()).filter(Boolean),
        experience: parseInt(profile.experience) || 0,
      }
      localStorage.setItem('irs_user', JSON.stringify(updated))
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 4000)
    } catch (err) {
      setSaveError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const change = (e) => setProfile({ ...profile, [e.target.name]: e.target.value })

  // Parse skills string into tags for display
  const skillTags = profile.skills
    ? profile.skills.split(',').map(s => s.trim()).filter(Boolean)
    : []

  return (
    <div style={{ maxWidth: 720, display: 'flex', flexDirection: 'column', gap: 22 }}>

      {/* ── Current CV status ── */}
      <div className="section-card">
        <div className="section-header"><h3>My CV / Resume</h3></div>
        <div style={{ padding: '4px 0' }}>
          {status === null ? (
            <p style={{ color: 'var(--text-light)', fontSize: 14 }}>Loading...</p>
          ) : status.has_resume ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{
                width: 48, height: 48, borderRadius: 12,
                background: 'var(--primary-light)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 24, flexShrink: 0,
              }}>📄</div>
              <div style={{ flex: 1 }}>
                <p style={{ fontWeight: 700, color: 'var(--text)', fontSize: 14 }}>CV on file</p>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {status.resume_path?.split('/').pop()}
                </p>
              </div>
              <span className="badge badge-success">✅ Uploaded</span>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{
                width: 48, height: 48, borderRadius: 12,
                background: 'var(--danger-light)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 24, flexShrink: 0,
              }}>📭</div>
              <p style={{ color: 'var(--danger)', fontSize: 14, fontWeight: 600 }}>
                No CV uploaded yet. Upload one to apply for jobs.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Upload / Update CV ── */}
      <div className="form-card">
        <h3 className="form-title">{status?.has_resume ? '🔄 Update CV' : '📤 Upload CV'}</h3>
        <p className="form-subtitle">
          {status?.has_resume
            ? 'Upload a new file to replace your current CV. We\'ll re-extract your profile info.'
            : 'Upload your CV — we\'ll automatically extract your skills, education, and experience.'}
        </p>

        {uploadMsg && (
          <div className="alert alert-success" style={{ marginBottom: 16 }}>
            ✅ {uploadMsg}
          </div>
        )}
        {uploadErr && (
          <div className="alert alert-error" style={{ marginBottom: 16 }}>
            ⚠️ {uploadErr}
          </div>
        )}

        {/* Auto-applied jobs notification */}
        {autoApplied.length > 0 && (
          <div style={{
            background: 'linear-gradient(135deg, var(--secondary-light), #a7f3d0)',
            border: '1px solid #6ee7b7',
            borderLeft: '4px solid var(--secondary)',
            borderRadius: 'var(--radius)',
            padding: '14px 16px',
            marginBottom: 16,
          }}>
            <p style={{ fontWeight: 700, color: 'var(--secondary-dark)', marginBottom: 8, fontSize: 14 }}>
              🎉 Auto-applied to {autoApplied.length} job{autoApplied.length > 1 ? 's' : ''}!
            </p>
            {autoApplied.map(j => (
              <div key={j.job_id} style={{ fontSize: 13, color: '#065f46', display: 'flex', gap: 8, alignItems: 'center' }}>
                <span>✓</span>
                <span><strong>{j.job_title}</strong> — {j.match_score.toFixed(0)}% match</span>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleUpload} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            className={`resume-dropzone ${dragOver ? 'drag-over' : ''} ${file ? 'has-file' : ''}`}
            onDragOver={e => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={e => { e.preventDefault(); setDragOver(false); e.dataTransfer.files[0] && handleFile(e.dataTransfer.files[0]) }}
            onClick={() => document.getElementById('profile-resume-input').click()}
          >
            <input
              id="profile-resume-input"
              type="file"
              accept=".pdf,.doc,.docx"
              style={{ display: 'none' }}
              onChange={e => e.target.files[0] && handleFile(e.target.files[0])}
            />
            {file ? (
              <>
                <div className="dropzone-icon">📄</div>
                <p className="dropzone-filename">{file.name}</p>
                <p className="dropzone-size">{(file.size / 1024).toFixed(0)} KB</p>
                <span className="dropzone-change">Click to change</span>
              </>
            ) : (
              <>
                <div className="dropzone-icon">📂</div>
                <p className="dropzone-text">Drag & drop your CV here</p>
                <p className="dropzone-sub">or click to browse</p>
                <p className="dropzone-hint">PDF, DOC, DOCX — max 5MB</p>
              </>
            )}
          </div>

          <div className="ai-notice">
            🤖 After upload, we'll scan your CV and pre-fill your profile with extracted skills, education, and experience.
          </div>

          <div className="form-actions">
            <button type="submit" className="btn-submit" disabled={uploading || !file}>
              {uploading ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                  <span style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }}>⏳</span>
                  Uploading & scanning...
                </span>
              ) : (
                status?.has_resume ? 'Update CV' : 'Upload CV'
              )}
            </button>
          </div>
        </form>
      </div>

      {/* ── Extracted Profile Form ── */}
      {showExtracted && (
        <div className="form-card" style={{ border: '2px solid var(--primary)', position: 'relative', overflow: 'hidden' }}>
          {/* Accent bar */}
          <div style={{
            position: 'absolute', top: 0, left: 0, right: 0, height: 4,
            background: 'linear-gradient(90deg, var(--primary), var(--purple))',
          }} />

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 6 }}>
            <div style={{
              width: 44, height: 44, borderRadius: 12, flexShrink: 0,
              background: 'var(--primary-light)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22,
            }}>🤖</div>
            <div>
              <h3 className="form-title" style={{ marginBottom: 2 }}>
                {extracted ? 'CV Scan Complete — Review & Save' : 'Update Your Profile'}
              </h3>
              <p className="form-subtitle" style={{ marginBottom: 0 }}>
                {extracted
                  ? 'We extracted the info below from your CV. Edit anything that looks wrong, then save.'
                  : 'Fill in your profile details and save.'}
              </p>
            </div>
          </div>

          {/* Extracted fields highlight */}
          {extracted && (
            <div style={{
              background: 'var(--primary-light)',
              border: '1px solid #c7d2fe',
              borderRadius: 'var(--radius)',
              padding: '12px 16px',
              marginBottom: 20,
              marginTop: 8,
              display: 'flex', flexWrap: 'wrap', gap: 10,
              fontSize: 13,
            }}>
              <span style={{ fontWeight: 700, color: 'var(--primary-dark)', width: '100%', marginBottom: 4 }}>
                📋 Extracted from your CV:
              </span>
              {extracted.full_name  && <span style={{ background: '#fff', borderRadius: 20, padding: '3px 12px', border: '1px solid #c7d2fe', color: 'var(--primary-dark)', fontWeight: 600 }}>👤 {extracted.full_name}</span>}
              {extracted.email      && <span style={{ background: '#fff', borderRadius: 20, padding: '3px 12px', border: '1px solid #c7d2fe', color: 'var(--primary-dark)', fontWeight: 600 }}>✉️ {extracted.email}</span>}
              {extracted.phone      && <span style={{ background: '#fff', borderRadius: 20, padding: '3px 12px', border: '1px solid #c7d2fe', color: 'var(--primary-dark)', fontWeight: 600 }}>📞 {extracted.phone}</span>}
              {extracted.education  && <span style={{ background: '#fff', borderRadius: 20, padding: '3px 12px', border: '1px solid #c7d2fe', color: 'var(--primary-dark)', fontWeight: 600 }}>🎓 {EDU_LABEL[extracted.education] || extracted.education}</span>}
              {extracted.experience > 0 && <span style={{ background: '#fff', borderRadius: 20, padding: '3px 12px', border: '1px solid #c7d2fe', color: 'var(--primary-dark)', fontWeight: 600 }}>💼 {extracted.experience} yrs exp</span>}
            </div>
          )}

          {saveSuccess && (
            <div className="alert alert-success" style={{ marginBottom: 16 }}>
              ✅ Profile saved successfully!
            </div>
          )}
          {saveError && (
            <div className="alert alert-error" style={{ marginBottom: 16 }}>
              ⚠️ {saveError}
            </div>
          )}

          <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="form-row">
              <div className="form-group">
                <label>Full Name</label>
                <input name="full_name" value={profile.full_name} onChange={change} placeholder="Your full name" />
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input name="phone" value={profile.phone} onChange={change} placeholder="+250788000000" />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Gender</label>
                <select name="gender" value={profile.gender} onChange={change}>
                  <option value="">Select gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="form-group">
                <label>Address</label>
                <input name="address" value={profile.address} onChange={change} placeholder="City, Country" />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Education Level</label>
                <select name="education" value={profile.education} onChange={change}>
                  {EDU_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Years of Experience</label>
                <input name="experience" type="number" min="0" value={profile.experience} onChange={change} placeholder="e.g. 3" />
              </div>
            </div>

            <div className="form-group">
              <label>
                Skills
                <span style={{ fontWeight: 400, fontSize: 12, color: 'var(--text-light)', marginLeft: 6 }}>
                  (comma-separated)
                </span>
              </label>
              <input
                name="skills"
                value={profile.skills}
                onChange={change}
                placeholder="e.g. JavaScript, React, Python, MySQL"
              />
              {/* Live skill tags preview */}
              {skillTags.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  {skillTags.map(s => (
                    <span key={s} style={{
                      background: 'var(--primary-light)', color: 'var(--primary-dark)',
                      borderRadius: 20, padding: '3px 12px', fontSize: 12, fontWeight: 700,
                    }}>{s}</span>
                  ))}
                </div>
              )}
            </div>

            <div className="form-actions">
              <button
                type="button"
                className="btn-cancel"
                onClick={() => setShowExtracted(false)}
              >
                Dismiss
              </button>
              <button type="submit" className="btn-submit" disabled={saving}>
                {saving ? 'Saving...' : '💾 Save Profile'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Show profile form button if not shown yet ── */}
      {!showExtracted && (
        <div className="form-card" style={{ textAlign: 'center', padding: '28px 24px' }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>👤</div>
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6, color: 'var(--text)' }}>Update Profile Info</h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 18, fontWeight: 500 }}>
            Edit your name, skills, education, and experience.
          </p>
          <button
            className="btn-submit"
            style={{ width: 'auto', padding: '10px 28px' }}
            onClick={() => setShowExtracted(true)}
          >
            Edit Profile
          </button>
        </div>
      )}

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  )
}
