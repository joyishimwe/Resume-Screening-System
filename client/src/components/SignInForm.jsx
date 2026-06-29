import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { loginUser, verifyOTP } from '../api'
import { IconCheckCircle, IconClose } from './Icons'
import '../pages/Login.css'

const ROLE_HOME = {
  admin:     '/admin/dashboard',
  recruiter: '/recruiter/dashboard',
  candidate: '/candidate/dashboard',
}

export function SignInForm({
  onClose,
  onSuccess,
  onSwitchToRegister,
  showClose = true,
  redirectOnSuccess = true,
}) {
  const navigate = useNavigate()

  const [email, setEmail] = useState('jodyneishimwe@gmail.com')
  const [password, setPassword] = useState('Ineza@12')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const [step, setStep] = useState(1)
  const [otpEmail, setOtpEmail] = useState('')
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [otpError, setOtpError] = useState('')
  const [otpLoading, setOtpLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [verified, setVerified] = useState(false)
  const inputRefs = useRef([])
  const countdownRef = useRef(null)

  useEffect(() => () => {
    if (countdownRef.current) clearInterval(countdownRef.current)
  }, [])

  const finishLogin = (user, token) => {
    localStorage.setItem('irs_token', token)
    localStorage.setItem('irs_user', JSON.stringify(user))
    if (onSuccess) {
      onSuccess(user)
    } else if (redirectOnSuccess) {
      navigate(ROLE_HOME[user.role] || '/')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email || !password) { setError('Please enter your email and password.'); return }
    setLoading(true); setError('')
    try {
      const res = await loginUser(email, password)
      if (res.otp_required) {
        setOtpEmail(res.email || email.toLowerCase())
        setStep(2)
        setTimeout(() => inputRefs.current[0]?.focus(), 100)
      } else if (res.token) {
        finishLogin(res.user, res.token)
      }
    } catch (err) {
      if (err.message?.includes('DOCTYPE') || err.message?.includes('not valid JSON')) {
        setError('Server needs to be restarted. Please restart the server and try again.')
      } else {
        setError(err.message)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleOtpChange = (i, val) => {
    if (!/^\d*$/.test(val)) return
    const newOtp = [...otp]
    newOtp[i] = val.slice(-1)
    setOtp(newOtp)
    setOtpError('')
    if (val && i < 5) inputRefs.current[i + 1]?.focus()
  }

  const handleOtpKeyDown = (i, e) => {
    if (e.key === 'Backspace' && !otp[i] && i > 0) inputRefs.current[i - 1]?.focus()
    if (e.key === 'Enter' && otp.join('').length === 6) handleVerifyOTP()
  }

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (pasted.length === 6) {
      setOtp(pasted.split(''))
      inputRefs.current[5]?.focus()
    }
  }

  const handleVerifyOTP = async (code) => {
    const otpCode = code || otp.join('')
    if (otpCode.length !== 6) { setOtpError('Please enter all 6 digits.'); return }
    setOtpLoading(true); setOtpError('')
    try {
      const res = await verifyOTP(otpEmail, otpCode)
      setVerified(true)
      let secs = 1
      setCountdown(secs)
      countdownRef.current = setInterval(() => {
        secs -= 1
        setCountdown(secs)
        if (secs <= 0) {
          clearInterval(countdownRef.current)
          finishLogin(res.user, res.token)
        }
      }, 1000)
    } catch (err) {
      setOtpError(err.message)
      setOtp(['', '', '', '', '', ''])
      setTimeout(() => inputRefs.current[0]?.focus(), 50)
    } finally {
      setOtpLoading(false)
    }
  }

  const handleResend = async () => {
    setResending(true); setOtpError(''); setOtp(['', '', '', '', '', ''])
    try {
      await loginUser(email, password)
      setTimeout(() => inputRefs.current[0]?.focus(), 100)
    } catch {
      setOtpError('Failed to resend code. Please go back and try again.')
    } finally {
      setResending(false)
    }
  }

  return (
    <>
      {showClose && onClose && (
        <button type="button" className="lp-modal-close" onClick={onClose} aria-label="Close">
          <IconClose size={18} />
        </button>
      )}

      {step === 1 && (
        <>
          <div className="login-card-header">
            <h2>Sign in</h2>
            <p className="login-sub">
              Enter your email and password. Your role is detected automatically.
            </p>
          </div>

          {error && <div className="login-error">{error}</div>}

          <form onSubmit={handleSubmit} className="login-form lp-modal-form">
            <div className="form-group">
              <label>Email address</label>
              <input
                type="email"
                value={email}
                onChange={e => { setEmail(e.target.value); setError('') }}
                placeholder="you@example.com"
                autoComplete="email"
                autoFocus
              />
            </div>
            <div className="form-group">
              <label>Password</label>
              <div className="password-field">
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError('') }}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
                <button type="button" className="toggle-pw" onClick={() => setShowPw(!showPw)}>
                  {showPw ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            <button type="submit" className="login-btn-primary" disabled={loading}>
              {loading ? 'Verifying…' : 'Continue'}
            </button>
          </form>

          <p className="login-footer-text">
            New candidate?{' '}
            {onSwitchToRegister ? (
              <button type="button" className="login-link" onClick={onSwitchToRegister}>
                Create an account
              </button>
            ) : (
              <button type="button" className="login-link" onClick={() => navigate('/register')}>
                Create an account
              </button>
            )}
          </p>
        </>
      )}

      {step === 2 && (
        <>
          <div className="login-card-header">
            <h2>Check your email</h2>
            <p className="login-sub">
              We sent a 6-digit code to<br />
              <span className="login-email-highlight">{otpEmail}</span>
            </p>
          </div>

          {otpError && <div className="login-error">{otpError}</div>}

          {verified && (
            <div className="login-success-box">
              <IconCheckCircle size={32} />
              <strong>Verified successfully</strong>
              <p>Redirecting in {countdown} second{countdown !== 1 ? 's' : ''}…</p>
            </div>
          )}

          {!verified && (
            <>
              <div className="login-otp-row" onPaste={handleOtpPaste}>
                {otp.map((digit, i) => (
                  <input
                    key={i}
                    ref={el => { inputRefs.current[i] = el }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    className={`login-otp-input${digit ? ' filled' : ''}`}
                    onChange={e => handleOtpChange(i, e.target.value)}
                    onKeyDown={e => handleOtpKeyDown(i, e)}
                    aria-label={`Digit ${i + 1}`}
                  />
                ))}
              </div>
              <button
                type="button"
                className="login-btn-primary"
                disabled={otpLoading || otp.join('').length !== 6}
                onClick={() => handleVerifyOTP()}
              >
                {otpLoading ? 'Verifying…' : 'Verify and sign in'}
              </button>
            </>
          )}

          {!verified && (
            <p className="login-footer-text">
              Didn&apos;t receive the code?{' '}
              <button type="button" className="login-link" disabled={resending} onClick={handleResend}>
                {resending ? 'Sending…' : 'Resend code'}
              </button>
            </p>
          )}

          <div className="login-footer-actions">
            <button
              type="button"
              className="login-link login-link-muted"
              onClick={() => { setStep(1); setOtp(['', '', '', '', '', '']); setOtpError('') }}
            >
              Back to sign in
            </button>
          </div>
        </>
      )}
    </>
  )
}
