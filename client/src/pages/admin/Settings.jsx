import { useState } from 'react'
import { updateUser, changePassword } from '../../api'

const stored = JSON.parse(localStorage.getItem('irs_user') || '{}')

const emptyProfile = {
  full_name:  stored.full_name  || stored.name || '',
  email:      stored.email      || '',
  phone:      stored.phone      || '',
  department: stored.department || '',
  address:    stored.address    || '',
  gender:     stored.gender     || '',
}

const emptyPw = { old_password: '', new_password: '', confirm_password: '' }

export default function Settings() {
  const [profile, setProfile] = useState(emptyProfile)
  const [pw, setPw] = useState(emptyPw)
  const [profileSuccess, setProfileSuccess] = useState(false)
  const [profileError,   setProfileError]   = useState('')
  const [pwSuccess, setPwSuccess] = useState(false)
  const [pwErrors, setPwErrors] = useState({})
  const [showPw, setShowPw] = useState({ old: false, new: false, confirm: false })

  const handleProfile = (e) => setProfile({ ...profile, [e.target.name]: e.target.value })
  const handlePw = (e) => { setPw({ ...pw, [e.target.name]: e.target.value }); setPwErrors({ ...pwErrors, [e.target.name]: '' }) }

  const saveProfile = async (e) => {
    e.preventDefault()
    setProfileError('')
    try {
      await updateUser(stored.id, profile)
      const updated = { ...stored, ...profile }
      localStorage.setItem('irs_user', JSON.stringify(updated))
      setProfileSuccess(true)
      setTimeout(() => setProfileSuccess(false), 3000)
    } catch (err) {
      setProfileError(err.message)
    }
  }

  const savePassword = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!pw.old_password) errs.old_password = 'Enter your current password'
    if (!pw.new_password) errs.new_password = 'Enter a new password'
    else if (pw.new_password.length < 6) errs.new_password = 'Minimum 6 characters'
    if (!pw.confirm_password) errs.confirm_password = 'Please confirm your new password'
    else if (pw.new_password !== pw.confirm_password) errs.confirm_password = 'Passwords do not match'
    if (Object.keys(errs).length) { setPwErrors(errs); return }
    try {
      await changePassword(pw.old_password, pw.new_password)
      setPwSuccess(true)
      setPw(emptyPw)
      setTimeout(() => setPwSuccess(false), 3000)
    } catch (err) {
      setPwErrors({ old_password: err.message })
    }
  }

  const toggle = (field) => setShowPw({ ...showPw, [field]: !showPw[field] })

  return (
    <div className="settings-wrapper">

      {/* Profile Info */}
      <div className="form-card" style={{ marginBottom: 24 }}>
        <h3 className="form-title">My Profile</h3>
        <p className="form-subtitle">Update your personal information</p>
        {profileSuccess && <div className="alert alert-success">✅ Profile updated successfully!</div>}
        {profileError   && <div className="alert alert-error">❌ {profileError}</div>}
        <form onSubmit={saveProfile} className="user-form">
          <div className="form-row">
            <div className="form-group">
              <label>Full Name</label>
              <input name="full_name" value={profile.full_name} onChange={handleProfile} />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input name="email" type="email" value={profile.email} onChange={handleProfile} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Phone</label>
              <input name="phone" value={profile.phone} onChange={handleProfile} />
            </div>
            <div className="form-group">
              <label>Department</label>
              <input name="department" value={profile.department} onChange={handleProfile} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Gender</label>
              <select name="gender" value={profile.gender} onChange={handleProfile}>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label>Address</label>
              <input name="address" value={profile.address} onChange={handleProfile} />
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-submit">Save Profile</button>
          </div>
        </form>
      </div>

      {/* Change Password */}
      <div className="form-card">
        <h3 className="form-title">Change Password</h3>
        <p className="form-subtitle">You must enter your current password to set a new one</p>
        {pwSuccess && <div className="alert alert-success">✅ Password changed successfully!</div>}
        <form onSubmit={savePassword} className="user-form">
          <div className="form-group">
            <label>Current Password *</label>
            <div className="password-field">
              <input
                name="old_password"
                type={showPw.old ? 'text' : 'password'}
                value={pw.old_password}
                onChange={handlePw}
                placeholder="Enter your current password"
              />
              <button type="button" className="toggle-pw" onClick={() => toggle('old')}>
                {showPw.old ? '🙈' : '👁️'}
              </button>
            </div>
            {pwErrors.old_password && <span className="field-error">{pwErrors.old_password}</span>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>New Password *</label>
              <div className="password-field">
                <input
                  name="new_password"
                  type={showPw.new ? 'text' : 'password'}
                  value={pw.new_password}
                  onChange={handlePw}
                  placeholder="Min. 6 characters"
                />
                <button type="button" className="toggle-pw" onClick={() => toggle('new')}>
                  {showPw.new ? '🙈' : '👁️'}
                </button>
              </div>
              {pwErrors.new_password && <span className="field-error">{pwErrors.new_password}</span>}
            </div>
            <div className="form-group">
              <label>Confirm New Password *</label>
              <div className="password-field">
                <input
                  name="confirm_password"
                  type={showPw.confirm ? 'text' : 'password'}
                  value={pw.confirm_password}
                  onChange={handlePw}
                  placeholder="Repeat new password"
                />
                <button type="button" className="toggle-pw" onClick={() => toggle('confirm')}>
                  {showPw.confirm ? '🙈' : '👁️'}
                </button>
              </div>
              {pwErrors.confirm_password && <span className="field-error">{pwErrors.confirm_password}</span>}
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn-cancel" onClick={() => { setPw(emptyPw); setPwErrors({}) }}>Clear</button>
            <button type="submit" className="btn-submit">Change Password</button>
          </div>
        </form>
      </div>
    </div>
  )
}
