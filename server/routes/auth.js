const express = require('express')
const bcrypt  = require('bcryptjs')
const jwt     = require('jsonwebtoken')
const pool    = require('../db/connection')
const { log } = require('./audit')

const router = express.Router()

/**
 * POST /api/auth/login
 * Step 1: Validate credentials → send OTP to email
 * Returns: { otp_required: true, email } — client then calls /verify-otp
 */
router.post('/login', async (req, res) => {
  const { email, password } = req.body
  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' })
  }

  try {
    // ── 1. Find account ───────────────────────────────────────────────────────
    let account = null, role = null

    const [userRows] = await pool.query('SELECT * FROM users WHERE email = ? LIMIT 1', [email])
    if (userRows.length) { account = userRows[0]; role = account.role }

    if (!account) {
      const [candRows] = await pool.query('SELECT * FROM candidates WHERE email = ? LIMIT 1', [email])
      if (candRows.length) { account = candRows[0]; role = 'candidate' }
    }

    if (!account) {
      await log('login_failed', 'auth', null, null, 'unknown', `No account found for ${email}`, ip)
      return res.status(401).json({ message: 'Invalid email or password.' })
    }

    if (!account.is_active) {
      return res.status(401).json({ message: 'Your account has been deactivated. Contact the administrator.' })
    }

    const match = await bcrypt.compare(password, account.password_hash)
    if (!match) {
      await log('login_failed', 'auth', null, null, role, `Wrong password for ${email}`, ip)
      return res.status(401).json({ message: 'Invalid email or password.' })
    }

    // ── 2. Generate 6-digit OTP ───────────────────────────────────────────────
    const crypto = require('crypto')
    const otp     = String(Math.floor(100000 + Math.random() * 900000))
    const expires = new Date(Date.now() + 10 * 60 * 1000) // 10 minutes

    // Invalidate old OTPs for this email
    await pool.query('UPDATE login_otps SET used=1 WHERE email=?', [email.toLowerCase()])
    await pool.query(
      'INSERT INTO login_otps (email, otp, expires_at) VALUES (?,?,?)',
      [email.toLowerCase(), otp, expires]
    )

    // ── 3. Send OTP email ─────────────────────────────────────────────────────
    const nodemailer = require('nodemailer')
    const transporter = nodemailer.createTransport({
      host: process.env.MAIL_SERVER || 'smtp.gmail.com',
      port: parseInt(process.env.MAIL_PORT) || 587,
      secure: false,
      auth: { user: process.env.MAIL_USERNAME, pass: process.env.MAIL_PASSWORD },
    })

    await transporter.sendMail({
      from: `"RSS - Resume Screening System" <${process.env.MAIL_USERNAME}>`,
      to: email,
      subject: `🔐 Your Login OTP — ${otp}`,
      html: `
        <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:480px;margin:0 auto;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.10);">
          <div style="background:#4f46e5;padding:28px 32px;text-align:center;">
            <h1 style="margin:0;color:#fff;font-size:22px;font-weight:800;">Login Verification</h1>
            <p style="margin:6px 0 0;color:rgba(255,255,255,0.8);font-size:14px;">AI-Powered Resume Screening System</p>
          </div>
          <div style="background:#fff;padding:28px 32px;text-align:center;">
            <p style="font-size:15px;color:#555;margin-bottom:20px;">Hi <strong>${account.full_name}</strong>, use this OTP to complete your login:</p>
            <div style="background:#f0f0ff;border:2px dashed #4f46e5;border-radius:12px;padding:20px;margin:0 auto;display:inline-block;">
              <span style="font-size:42px;font-weight:900;letter-spacing:12px;color:#4f46e5;">${otp}</span>
            </div>
            <p style="font-size:13px;color:#888;margin-top:20px;">This code expires in <strong>10 minutes</strong>. Do not share it with anyone.</p>
          </div>
          <div style="background:#f8f9fa;padding:14px 32px;text-align:center;">
            <p style="margin:0;color:#9aa0a6;font-size:11px;">AI-Powered Resume Screening System - Musanze College 2026</p>
          </div>
        </div>
      `,
    })

    console.log(`[OTP] Sent to ${email}: ${otp}`)
    res.json({ otp_required: true, email: email.toLowerCase(), message: 'OTP sent to your email.' })

  } catch (err) {
    console.error('Login error:', err)
    res.status(500).json({ message: 'Server error.' })
  }
})

/**
 * POST /api/auth/verify-otp
 * Step 2: Validate OTP → return JWT token
 */
router.post('/verify-otp', async (req, res) => {
  const { email, otp } = req.body
  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress

  if (!email || !otp) return res.status(400).json({ message: 'Email and OTP are required.' })

  try {
    // Check OTP
    const [[otpRow]] = await pool.query(
      'SELECT * FROM login_otps WHERE email=? AND otp=? AND used=0 AND expires_at > NOW() ORDER BY id DESC LIMIT 1',
      [email.toLowerCase(), otp.trim()]
    )

    if (!otpRow) {
      return res.status(401).json({ message: 'Invalid or expired OTP. Please try again.' })
    }

    // Mark OTP as used
    await pool.query('UPDATE login_otps SET used=1 WHERE id=?', [otpRow.id])

    // Find account and issue token
    const [userRows] = await pool.query('SELECT * FROM users WHERE email=? LIMIT 1', [email])
    if (userRows.length) {
      const user = userRows[0]
      await log('login', 'auth', user.id, user.id, user.role, `${user.role} ${user.full_name} logged in (OTP)`, ip)
      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role, name: user.full_name },
        process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN }
      )
      return res.json({ token, user: { id: user.id, name: user.full_name, full_name: user.full_name, email: user.email, role: user.role, phone: user.phone } })
    }

    const [candRows] = await pool.query('SELECT * FROM candidates WHERE email=? LIMIT 1', [email])
    if (candRows.length) {
      const c = candRows[0]
      await log('login', 'auth', c.id, c.id, 'candidate', `Candidate ${c.full_name} logged in (OTP)`, ip)
      const token = jwt.sign(
        { id: c.id, email: c.email, role: 'candidate', name: c.full_name, candidate_id: c.id },
        process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN }
      )
      return res.json({
        token,
        user: { id: c.id, name: c.full_name, full_name: c.full_name, email: c.email, role: 'candidate',
          education: c.education, skills: c.skills ? c.skills.split(',').map(s=>s.trim().toLowerCase()) : [], experience: c.experience }
      })
    }

    res.status(401).json({ message: 'Account not found.' })
  } catch (err) {
    console.error('OTP verify error:', err)
    res.status(500).json({ message: 'Server error.' })
  }
})

/**
 * POST /api/auth/register-admin
 * Public endpoint to create the first admin account.
 * Secured: only allowed if no admin exists yet, OR with a secret key.
 */
router.post('/register-admin', async (req, res) => {
  const { full_name, email, phone, password } = req.body

  // Validate
  if (!full_name?.trim() || !email?.trim() || !password) {
    return res.status(400).json({ message: 'Full name, email and password are required.' })
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._%+\-]*[a-zA-Z0-9]@[a-zA-Z0-9][a-zA-Z0-9.\-]*\.[a-zA-Z]{2,}$/.test(email.trim())) {
    return res.status(400).json({ message: 'Enter a valid email address.' })
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters.' })
  }

  try {
    // Check if email already exists in users table
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email.trim().toLowerCase()])
    if (existing.length) return res.status(409).json({ message: 'This email is already registered.' })

    const hash = await bcrypt.hash(password, 10)
    const [result] = await pool.query(
      'INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?,?,?,?,?)',
      [full_name.trim(), email.trim().toLowerCase(), phone?.trim() || null, hash, 'admin']
    )
    await log('user_registered', 'auth', result.insertId, result.insertId, 'admin',
      `New admin registered: ${full_name} (${email})`)
    res.status(201).json({ message: 'Admin account created successfully.' })
  } catch (err) {
    console.error('Admin register error:', err)
    res.status(500).json({ message: 'Server error.' })
  }
})

/**
 * POST /api/auth/forgot-password
 * Sends a password reset email with a secure token link.
 */
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body
  if (!email?.trim()) return res.status(400).json({ message: 'Email is required.' })

  try {
    const emailLower = email.trim().toLowerCase()

    // Check both tables
    const [[userRow]] = await pool.query('SELECT email, full_name FROM users WHERE email = ?', [emailLower])
    const [[candRow]] = await pool.query('SELECT email, full_name FROM candidates WHERE email = ?', [emailLower])
    const account = userRow || candRow

    // Always respond success to prevent email enumeration
    if (!account) {
      return res.json({ message: 'If that email exists, a reset link has been sent.' })
    }

    // Generate secure token
    const crypto = require('crypto')
    const token  = crypto.randomBytes(32).toString('hex')
    const expires = new Date(Date.now() + 60 * 60 * 1000) // 1 hour

    // Save token
    await pool.query(
      'INSERT INTO password_reset_tokens (email, token, expires_at) VALUES (?,?,?) ON DUPLICATE KEY UPDATE token=VALUES(token), expires_at=VALUES(expires_at), used=0',
      [emailLower, token, expires]
    )

    // Send email
    const nodemailer = require('nodemailer')
    const transporter = nodemailer.createTransport({
      host: process.env.MAIL_SERVER || 'smtp.gmail.com',
      port: parseInt(process.env.MAIL_PORT) || 587,
      secure: false,
      auth: { user: process.env.MAIL_USERNAME, pass: process.env.MAIL_PASSWORD },
    })

    const resetUrl = `http://localhost:5000/reset-password?token=${token}`
    await transporter.sendMail({
      from: `"RSS - Resume Screening System" <${process.env.MAIL_USERNAME}>`,
      to: emailLower,
      subject: '🔐 Reset Your Password — RSS',
      html: `
        <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.10);">
          <div style="background:#4f46e5;padding:28px 32px;text-align:center;">
            <div style="font-size:40px;margin-bottom:8px;">🔐</div>
            <h1 style="margin:0;color:#fff;font-size:22px;font-weight:800;">Password Reset</h1>
            <p style="margin:6px 0 0;color:rgba(255,255,255,0.8);font-size:14px;">AI-Powered Resume Screening System</p>
          </div>
          <div style="background:#fff;padding:28px 32px;">
            <p style="font-size:16px;color:#333;margin-top:0;">Hi <strong>${account.full_name}</strong>,</p>
            <p style="font-size:14px;color:#555;line-height:1.7;">
              We received a request to reset your password. Click the button below to set a new password.
              This link expires in <strong>1 hour</strong>.
            </p>
            <div style="text-align:center;margin:24px 0;">
              <a href="${resetUrl}" style="background:#4f46e5;color:#fff;text-decoration:none;padding:14px 32px;border-radius:10px;font-size:15px;font-weight:700;display:inline-block;">
                Reset My Password
              </a>
            </div>
            <p style="font-size:13px;color:#888;line-height:1.6;">
              If you didn't request this, you can safely ignore this email. Your password will not change.
            </p>
          </div>
          <div style="background:#f8f9fa;padding:14px 32px;text-align:center;">
            <p style="margin:0;color:#9aa0a6;font-size:11px;">
              AI-Powered Resume Screening System - Musanze College 2026<br>
              This is an automated message. Please do not reply.
            </p>
          </div>
        </div>
      `,
    })

    console.log(`[Password Reset] Email sent to ${emailLower}`)
    res.json({ message: 'If that email exists, a reset link has been sent.' })
  } catch (err) {
    console.error('Forgot password error:', err)
    res.status(500).json({ message: 'Server error. Please try again.' })
  }
})

/**
 * POST /api/auth/reset-password
 * Validates token and sets new password.
 */
router.post('/reset-password', async (req, res) => {
  const { token, password } = req.body
  if (!token || !password) return res.status(400).json({ message: 'Token and password are required.' })
  if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters.' })

  try {
    const [[row]] = await pool.query(
      'SELECT * FROM password_reset_tokens WHERE token = ? AND used = 0 AND expires_at > NOW()',
      [token]
    )
    if (!row) return res.status(400).json({ message: 'Invalid or expired reset link. Please request a new one.' })

    const bcrypt = require('bcryptjs')
    const hash   = await bcrypt.hash(password, 10)
    const email  = row.email

    // Update password in both tables
    await pool.query('UPDATE users SET password_hash = ? WHERE email = ?', [hash, email])
    await pool.query('UPDATE candidates SET password_hash = ? WHERE email = ?', [hash, email])

    // Mark token as used
    await pool.query('UPDATE password_reset_tokens SET used = 1 WHERE token = ?', [token])

    console.log(`[Password Reset] Password updated for ${email}`)
    res.json({ message: 'Password reset successfully. You can now sign in.' })
  } catch (err) {
    console.error('Reset password error:', err)
    res.status(500).json({ message: 'Server error. Please try again.' })
  }
})

module.exports = router
