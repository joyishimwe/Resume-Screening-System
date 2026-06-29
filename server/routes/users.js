const express = require('express')
const bcrypt  = require('bcryptjs')
const pool    = require('../db/connection')
const auth    = require('../middleware/auth')
const { log } = require('./audit')

const router = express.Router()

// GET /api/users — list recruiters + candidates (admin only)
router.get('/', auth(['admin']), async (req, res) => {
  try {
    const [recruiters] = await pool.query(
      "SELECT id, full_name, email, phone, role, department, is_active, created_at FROM users WHERE role != 'admin'"
    )
    const [candidates] = await pool.query(
      "SELECT id, full_name, email, phone, 'candidate' AS role, NULL AS department, is_active, created_at FROM candidates"
    )
    res.json([...recruiters, ...candidates])
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// POST /api/users — add new recruiter (admin only)
router.post('/', auth(['admin']), async (req, res) => {
  const { full_name, email, phone, password, department } = req.body
  if (!full_name || !email || !password || !phone) {
    return res.status(400).json({ message: 'Name, email, phone and password are required.' })
  }
  try {
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email])
    if (existing.length > 0) return res.status(409).json({ message: 'Email already exists.' })
    const hash = await bcrypt.hash(password, 10)
    const [result] = await pool.query(
      'INSERT INTO users (full_name, email, password_hash, phone, role, department) VALUES (?,?,?,?,?,?)',
      [full_name, email, hash, phone, 'recruiter', department || null]
    )
    await log('user_created', 'user', result.insertId, req.user.id, 'admin', `Admin created recruiter: ${full_name} (${email})`)
    res.status(201).json({ message: 'Recruiter added successfully.', id: result.insertId })
  } catch (err) {
    console.error(err)
    res.status(500).json({ message: 'Server error.' })
  }
})

// ── /me routes MUST come before /:id to avoid "me" being treated as an id ──

// PUT /api/users/me — update own profile
router.put('/me', auth(['admin', 'recruiter']), async (req, res) => {
  const { full_name, email, phone, department } = req.body
  if (!full_name?.trim()) return res.status(400).json({ message: 'Full name is required.' })
  if (!email?.trim())     return res.status(400).json({ message: 'Email is required.' })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
    return res.status(400).json({ message: 'Enter a valid email address.' })
  try {
    // Verify user exists
    const [userCheck] = await pool.query('SELECT id FROM users WHERE id=?', [req.user.id])
    if (!userCheck.length) return res.status(404).json({ message: 'User account not found.' })

    // Check email not taken by another user
    const [existing] = await pool.query(
      'SELECT id FROM users WHERE email = ? AND id != ?', [email.trim().toLowerCase(), req.user.id]
    )
    if (existing.length) return res.status(409).json({ message: 'That email is already in use.' })

    await pool.query(
      'UPDATE users SET full_name=?, email=?, phone=?, department=? WHERE id=?',
      [full_name.trim(), email.trim().toLowerCase(), phone?.trim() || null, department?.trim() || null, req.user.id]
    )
    await log('profile_updated', 'user', req.user.id, req.user.id, req.user.role,
      `${req.user.role} id=${req.user.id} updated their profile`)
    res.json({ message: 'Profile updated.' })
  } catch (err) {
    console.error('Update profile error:', err.message, err.code)
    res.status(500).json({ message: err.message || 'Server error.' })
  }
})

// PUT /api/users/me/password — change own password
router.put('/me/password', auth(['admin', 'recruiter']), async (req, res) => {
  const { old_password, new_password } = req.body
  if (!old_password || !new_password) {
    return res.status(400).json({ message: 'old_password and new_password are required.' })
  }
  const strongPw = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/
  if (!strongPw.test(new_password)) {
    return res.status(400).json({ message: 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.' })
  }
  try {
    const [rows] = await pool.query('SELECT password_hash FROM users WHERE id=?', [req.user.id])
    if (!rows.length) return res.status(404).json({ message: 'User not found.' })
    const match = await bcrypt.compare(old_password, rows[0].password_hash)
    if (!match) return res.status(401).json({ message: 'Current password is incorrect.' })
    const hash = await bcrypt.hash(new_password, 10)
    await pool.query('UPDATE users SET password_hash=? WHERE id=?', [hash, req.user.id])
    await log('password_changed', 'user', req.user.id, req.user.id, req.user.role,
      `${req.user.role} id=${req.user.id} changed their password`)
    res.json({ message: 'Password changed.' })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// PUT /api/users/candidate/:id — admin edits candidate info
router.put('/candidate/:id', auth(['admin']), async (req, res) => {
  const { full_name, email, phone, address, gender } = req.body
  try {
    await pool.query(
      'UPDATE candidates SET full_name=?, email=?, phone=?, address=?, gender=? WHERE id=?',
      [full_name, email, phone, address, gender, req.params.id]
    )
    res.json({ message: 'Candidate updated.' })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// PATCH /api/users/candidate/:id/status — admin activate/deactivate candidate
router.patch('/candidate/:id/status', auth(['admin']), async (req, res) => {
  try {
    await pool.query('UPDATE candidates SET is_active=? WHERE id=?', [req.body.is_active ? 1 : 0, req.params.id])
    const action = req.body.is_active ? 'user_activated' : 'user_deactivated'
    await log(action, 'candidate', parseInt(req.params.id), req.user.id, 'admin', `Admin ${action.replace('_', ' ')} candidate id=${req.params.id}`)
    res.json({ message: 'Candidate status updated.' })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// PUT /api/users/:id — update user info (admin only)
router.put('/:id', auth(['admin']), async (req, res) => {
  const { full_name, email, phone, department, role } = req.body
  try {
    await pool.query(
      'UPDATE users SET full_name=?, email=?, phone=?, department=?, role=? WHERE id=?',
      [full_name, email, phone, department, role, req.params.id]
    )
    res.json({ message: 'User updated.' })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// DELETE /api/users/:id — admin deletes a recruiter
router.delete('/:id', auth(['admin']), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT role FROM users WHERE id=?', [req.params.id])
    if (!rows.length) return res.status(404).json({ message: 'User not found.' })
    if (rows[0].role === 'admin') return res.status(403).json({ message: 'Cannot delete admin accounts.' })
    await pool.query('DELETE FROM users WHERE id=?', [req.params.id])
    res.json({ message: 'User deleted.' })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// PATCH /api/users/:id/status — activate / deactivate (admin only)
router.patch('/:id/status', auth(['admin']), async (req, res) => {
  try {
    await pool.query('UPDATE users SET is_active=? WHERE id=?', [req.body.is_active ? 1 : 0, req.params.id])
    const action = req.body.is_active ? 'user_activated' : 'user_deactivated'
    await log(action, 'user', parseInt(req.params.id), req.user.id, 'admin', `Admin ${action.replace('_', ' ')} user id=${req.params.id}`)
    res.json({ message: 'Status updated.' })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

module.exports = router
