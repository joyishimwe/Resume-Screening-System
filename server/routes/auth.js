const express = require('express')
const bcrypt  = require('bcryptjs')
const jwt     = require('jsonwebtoken')
const pool    = require('../db/connection')
const { log } = require('./audit')

const router = express.Router()

/**
 * POST /api/auth/login
 * Single login endpoint for all roles: admin, recruiter, candidate
 * Body: { email, password, role }
 */
router.post('/login', async (req, res) => {
  const { email, password, role } = req.body
  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress

  if (!email || !password || !role) {
    return res.status(400).json({ message: 'Email, password and role are required.' })
  }

  const validRoles = ['admin', 'recruiter', 'candidate']
  if (!validRoles.includes(role)) {
    return res.status(400).json({ message: 'Invalid role. Must be admin, recruiter, or candidate.' })
  }

  try {
    let user = null

    if (role === 'candidate') {
      const [rows] = await pool.query(
        'SELECT * FROM candidates WHERE email = ? AND is_active = 1 LIMIT 1',
        [email]
      )
      if (!rows.length) {
        await log('login_failed', 'auth', null, null, 'candidate', `Failed login attempt for ${email}`, ip)
        return res.status(401).json({ message: 'Invalid credentials or account deactivated.' })
      }

      const candidate = rows[0]
      const match = await bcrypt.compare(password, candidate.password_hash)
      if (!match) {
        await log('login_failed', 'auth', null, null, 'candidate', `Wrong password for ${email}`, ip)
        return res.status(401).json({ message: 'Invalid email or password.' })
      }

      await log('login', 'auth', candidate.id, candidate.id, 'candidate', `Candidate ${candidate.full_name} logged in`, ip)

      const token = jwt.sign(
        { id: candidate.id, email: candidate.email, role: 'candidate', name: candidate.full_name, candidate_id: candidate.id },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN }
      )

      return res.json({
        token,
        user: {
          id:         candidate.id,
          name:       candidate.full_name,
          email:      candidate.email,
          role:       'candidate',
          education:  candidate.education,
          skills:     candidate.skills ? candidate.skills.split(',').map(s => s.trim().toLowerCase()) : [],
          experience: candidate.experience,
        }
      })
    }

    // Admin or Recruiter — from users table
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE email = ? AND role = ? AND is_active = 1 LIMIT 1',
      [email, role]
    )
    if (!rows.length) {
      await log('login_failed', 'auth', null, null, role, `Failed login attempt for ${email}`, ip)
      return res.status(401).json({ message: 'Invalid credentials or account deactivated.' })
    }

    user = rows[0]
    const match = await bcrypt.compare(password, user.password_hash)
    if (!match) {
      await log('login_failed', 'auth', null, null, role, `Wrong password for ${email}`, ip)
      return res.status(401).json({ message: 'Invalid email or password.' })
    }

    await log('login', 'auth', user.id, user.id, user.role, `${user.role} ${user.full_name} logged in`, ip)

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.full_name },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    )

    return res.json({
      token,
      user: {
        id:         user.id,
        name:       user.full_name,
        email:      user.email,
        role:       user.role,
        phone:      user.phone,
        department: user.department,
      }
    })
  } catch (err) {
    console.error('Login error:', err)
    res.status(500).json({ message: 'Server error.' })
  }
})

module.exports = router
