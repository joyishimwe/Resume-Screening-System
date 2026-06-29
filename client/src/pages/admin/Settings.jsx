import { useState } from 'react'
import { updateMyProfile, changePassword } from '../../api'

function getStored() {
  return JSON.parse(localStorage.getItem('irs_user') || '{}')
}

const strongPwRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/

export default function Settings() {
  const stored = getStored()

  const [profile, setProfile] = useState({
    full_name:  stored.full_name || stored.name || '',
    email:      stored.email     || '',
    phone:      stored.phone     || '',
    department: stored.department || '',
  })
  const [profileMsg,  setProfileMsg]  = useState({ type: '', text: '' })
  const [profileSaving, setProfileSaving] = useState(false)

  const [pw, setPw] = useState({ old_password: '', new_password: '', confirm_password: '' })
  const [pwErrors,  setPwErrors]  = useState({})
  const [pwMsg,     setPwMsg]     = useState({ type: '', text: '' })
  const [pwSaving,  setPwSaving]  = useState(false)
  const [showPw, setShowPw] = useState({ old: false, new: false, confirm: false })

  // ── Profile handlers ────────────────────────────────────────────────────────
  const handleProfile = (e) => {
    setProfile({ ...profile, [e.target.name]: e.target.value })
    setProfileMsg({ type: '', text: '' })
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    if (!profile.full_name.trim()) return setProfileMsg({ type: 'error', text: 'Full name is required.' })
    if (!profile.email.trim())     return setProfileMsg({ type: 'error', text: 'Email is required.' })
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim()))
      return setProfileMsg({ type: 'error', text: 'Enter a valid email address.' })

    setProfileSaving(true)
    setProfileMsg({ type: '', text: '' })
    try {
      await updateMyProfile(profile)
      // Update localStorage so the header name refreshes
      const updated = { ...getStored(), ...profile, name: profile.full_name }
      localStorage.setItem('irs_user', JSON.stringify(updated))
      setProfileMsg({ type: 'success', text: 'Profile updated successfully!' })
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.message || 'Failed to update profile.' })
    } finally {
      setProfileSaving(false)
    }
  }

  // ── Password handlers ───────────────────────────────────────────────────────
  const handlePw = (e) => {
    setPw({ ...pw, [e.target.name]: e.target.value })
    setPwErrors({ ...pwErrors, [e.target.name]: '' })
    setPwMsg({ type: '', text: '' })
  }

  const savePassword = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!pw.old_password) errs.old_password = 'Enter your current password.'
    if (!pw.new_password) {
      errs.new_password = 'Enter a new password.'
    } else if (!strongPwRegex.test(pw.new_password)) {
      errs.new_password = 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.'
    }
    if (!pw.confirm_password) {
      errs.confirm_password = 'Please confirm your new password.'
    } else if (pw.new_password !== pw.confirm_password) {
      errs.confirm_password = 'Passwords do not match.'
    }
    if (Object.keys(errs).length) { setPwErrors(errs); return }

    setPwSaving(true)
    setPwMsg({ type: '', text: '' })
    try {
      await changePassword(pw.old_password, pw.new_password)
      setPwMsg({ type: 'success', text: 'Password changed successfully!' })
      setPw({ old_password: '', new_password: '', confirm_password: '' })
    } catch (err) {
      setPwErrors({ old_password: err.message || 'Failed to change password.' })
    } finally {
      setPwSaving(false)
    }
  }

  const toggle = (field) => setShowPw(s => ({ ...s, [field]: !s[field] }))

  // ── Shared input style ──────────────────────────────────────────────────────
  const inputStyle = {
    width: '100%', padding: '10px 14px', borderRadius: 8,
    border: '1.5px solid #e2e8f0', fontSize: 14, outline: 'none',
    background: '#f8fafc', boxSizing: 'border-box',
    transition: 'border-color 0.2s',
  }
  const labelStyle = { fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6, display: 'block' }
  const cardStyle  = {
    background: '#fff', borderRadius: 14, padding: '28px 32px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.07)', marginBottom: 24,
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '24px 16px' }}>

      {/* ── Profile Card ── */}
      <div style={cardStyle}>
        <div style={{ marginBottom: 20 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#1e293b' }}>My Profile</h3>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>Update your name, email and contact details</p>
        </div>

        {profileMsg.text && (
          <div style={{
            padding: '10px 16px', borderRadius: 8, marginBottom: 16, fontSize: 13, fontWeight: 600,
            background: profileMsg.type === 'success' ? '#dcfce7' : '#fee2e2',
            color:      profileMsg.type === 'success' ? '#15803d'  : '#dc2626',
            border:     `1px solid ${profileMsg.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
          }}>
            {profileMsg.text}
          </div>
        )}

        <form onSubmit={saveProfile}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 20px' }}>
            <div>
              <label style={labelStyle}>Full Name *</label>
              <input
                name="full_name" value={profile.full_name} onChange={handleProfile}
                placeholder="Your full name" style={inputStyle}
                onFocus={e => e.target.style.borderColor = '#e85d4c'}
                onBlur={e  => e.target.style.borderColor = '#e2e8f0'}
              />
            </div>
            <div>
              <label style={labelStyle}>Email Address *</label>
              <input
                name="email" type="email" value={profile.email} onChange={handleProfile}
                placeholder="you@example.com" style={inputStyle}
                onFocus={e => e.target.style.borderColor = '#e85d4c'}
                onBlur={e  => e.target.style.borderColor = '#e2e8f0'}
              />
            </div>
            <div>
              <label style={labelStyle}>Phone</label>
              <input
                name="phone" value={profile.phone} onChange={handleProfile}
                placeholder="e.g. 0789467644" style={inputStyle}
                onFocus={e => e.target.style.borderColor = '#e85d4c'}
                onBlur={e  => e.target.style.borderColor = '#e2e8f0'}
              />
            </div>
          </div>
          <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" disabled={profileSaving} style={{
              background: profileSaving ? '#f0b8b0' : '#e85d4c', color: '#fff',
              border: 'none', borderRadius: 8, padding: '10px 28px',
              fontSize: 14, fontWeight: 700, cursor: profileSaving ? 'default' : 'pointer',
            }}>
              {profileSaving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>

      {/* ── Change Password Card ── */}
      <div style={cardStyle}>
        <div style={{ marginBottom: 20 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#1e293b' }}>Change Password</h3>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
            Must be at least 8 characters with uppercase, lowercase, number and special character
          </p>
        </div>

        {pwMsg.text && (
          <div style={{
            padding: '10px 16px', borderRadius: 8, marginBottom: 16, fontSize: 13, fontWeight: 600,
            background: pwMsg.type === 'success' ? '#dcfce7' : '#fee2e2',
            color:      pwMsg.type === 'success' ? '#15803d'  : '#dc2626',
            border:     `1px solid ${pwMsg.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
          }}>
            {pwMsg.text}
          </div>
        )}

        <form onSubmit={savePassword}>
          {/* Current password */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Current Password *</label>
            <div style={{ position: 'relative' }}>
              <input
                name="old_password" type={showPw.old ? 'text' : 'password'}
                value={pw.old_password} onChange={handlePw}
                placeholder="Enter your current password"
                style={{ ...inputStyle, paddingRight: 44 }}
                onFocus={e => e.target.style.borderColor = '#e85d4c'}
                onBlur={e  => e.target.style.borderColor = pwErrors.old_password ? '#dc2626' : '#e2e8f0'}
              />
              <button type="button" onClick={() => toggle('old')} style={{
                position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', cursor: 'pointer', fontSize: 16,
              }}>{showPw.old ? 'Hide' : 'Show'}</button>
            </div>
            {pwErrors.old_password && <span style={{ fontSize: 12, color: '#dc2626', marginTop: 4, display: 'block' }}>{pwErrors.old_password}</span>}
          </div>

          {/* New + Confirm */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 20px' }}>
            <div>
              <label style={labelStyle}>New Password *</label>
              <div style={{ position: 'relative' }}>
                <input
                  name="new_password" type={showPw.new ? 'text' : 'password'}
                  value={pw.new_password} onChange={handlePw}
                  placeholder="Min. 8 chars, A-Z, 0-9, @#..."
                  style={{ ...inputStyle, paddingRight: 44 }}
                  onFocus={e => e.target.style.borderColor = '#e85d4c'}
                  onBlur={e  => e.target.style.borderColor = pwErrors.new_password ? '#dc2626' : '#e2e8f0'}
                />
                <button type="button" onClick={() => toggle('new')} style={{
                  position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', fontSize: 16,
                }}>{showPw.new ? 'Hide' : 'Show'}</button>
              </div>
              {pwErrors.new_password && <span style={{ fontSize: 12, color: '#dc2626', marginTop: 4, display: 'block' }}>{pwErrors.new_password}</span>}
            </div>
            <div>
              <label style={labelStyle}>Confirm New Password *</label>
              <div style={{ position: 'relative' }}>
                <input
                  name="confirm_password" type={showPw.confirm ? 'text' : 'password'}
                  value={pw.confirm_password} onChange={handlePw}
                  placeholder="Repeat new password"
                  style={{ ...inputStyle, paddingRight: 44 }}
                  onFocus={e => e.target.style.borderColor = '#e85d4c'}
                  onBlur={e  => e.target.style.borderColor = pwErrors.confirm_password ? '#dc2626' : '#e2e8f0'}
                />
                <button type="button" onClick={() => toggle('confirm')} style={{
                  position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', fontSize: 16,
                }}>{showPw.confirm ? 'Hide' : 'Show'}</button>
              </div>
              {pwErrors.confirm_password && <span style={{ fontSize: 12, color: '#dc2626', marginTop: 4, display: 'block' }}>{pwErrors.confirm_password}</span>}
            </div>
          </div>

          {/* Password strength hint */}
          {pw.new_password && (
            <div style={{ marginTop: 10, fontSize: 12, color: strongPwRegex.test(pw.new_password) ? '#15803d' : '#d97706' }}>
              {strongPwRegex.test(pw.new_password)
                ? '✅ Strong password'
                : '⚠️ Must include uppercase, lowercase, number and special character (min. 8 chars)'}
            </div>
          )}

          <div style={{ marginTop: 20, display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" onClick={() => { setPw({ old_password: '', new_password: '', confirm_password: '' }); setPwErrors({}); setPwMsg({ type: '', text: '' }) }}
              style={{
                background: '#f1f5f9', color: '#475569', border: 'none',
                borderRadius: 8, padding: '10px 20px', fontSize: 14, fontWeight: 600, cursor: 'pointer',
              }}>
              Clear
            </button>
            <button type="submit" disabled={pwSaving} style={{
              background: pwSaving ? '#f0b8b0' : '#e85d4c', color: '#fff',
              border: 'none', borderRadius: 8, padding: '10px 28px',
              fontSize: 14, fontWeight: 700, cursor: pwSaving ? 'default' : 'pointer',
            }}>
              {pwSaving ? 'Changing...' : 'Change Password'}
            </button>
          </div>
        </form>
      </div>

    </div>
  )
}
