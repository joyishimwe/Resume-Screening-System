const express = require('express')
const { evaluateProfileAgainstJob } = require('../utils/requirementMatch')
const bcrypt  = require('bcryptjs')
const jwt     = require('jsonwebtoken')
const pool    = require('../db/connection')
const auth    = require('../middleware/auth')
const { log } = require('./audit')

const router = express.Router()

// ── Public: Register ──────────────────────────────────────────────────────────
router.post('/register', async (req, res) => {
  const { full_name, email, phone, password, gender, date_of_birth, address, education, field_of_study, skills, experience } = req.body

  // ── Server-side validation ──────────────────────────────────────────────────
  const errors = {}

  // Full name
  if (!full_name?.trim()) {
    errors.full_name = 'Full name is required.'
  } else if (!/^[a-zA-ZÀ-ÿ'\- ]{3,80}$/.test(full_name.trim())) {
    errors.full_name = 'Name must be 3–80 letters only.'
  }

  // Email — local part must start/end with letter or number, no dot before @
  if (!email?.trim()) {
    errors.email = 'Email is required.'
  } else {
    const e = email.trim()
    const validEmail = /^[a-zA-Z0-9][a-zA-Z0-9._%+\-]*[a-zA-Z0-9]@[a-zA-Z0-9][a-zA-Z0-9.\-]*\.[a-zA-Z]{2,}$/.test(e)
    const noConsecDots = !/\.\./.test(e)
    const noDotBeforeAt = !/\.@/.test(e)
    const noDotAfterAt  = !/@\./.test(e)
    if (!validEmail || !noConsecDots || !noDotBeforeAt || !noDotAfterAt) {
      errors.email = 'Enter a valid email address (e.g. name@gmail.com). Cannot start or end with a dot.'
    }
  }

  // Phone — exactly 10 digits local OR international with country code (10-12 digits after +)
  if (phone) {
    const trimmed  = phone.trim()
    const digits   = trimmed.replace(/\D/g, '')
    const localOk  = /^0\d{9}$/.test(digits)
    const intlClean = trimmed.replace(/[\s\-()]/g, '')
    const intlOk   = /^\+\d+$/.test(intlClean) && intlClean.slice(1).length >= 10 && intlClean.slice(1).length <= 12
    if (!localOk && !intlOk) {
      errors.phone = 'Phone must be exactly 10 digits (e.g. 0789467644) or international format (e.g. +250789467644).'
    }
  }

  // Password
  if (!password) {
    errors.password = 'Password is required.'
  } else if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters.'
  } else if (!/[A-Z]/.test(password)) {
    errors.password = 'Password must contain at least one uppercase letter.'
  } else if (!/[a-z]/.test(password)) {
    errors.password = 'Password must contain at least one lowercase letter.'
  } else if (!/[0-9]/.test(password)) {
    errors.password = 'Password must contain at least one number.'
  } else if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.password = 'Password must contain at least one special character.'
  }

  // Experience
  if (experience !== undefined && experience !== null && experience !== '') {
    const exp = parseInt(experience)
    if (isNaN(exp) || exp < 0 || exp > 70) {
      errors.experience = 'Experience must be between 0 and 70 years.'
    }
  }

  // Field of study
  if (!field_of_study) {
    errors.field_of_study = 'Please select your field of study.'
  }

  if (Object.keys(errors).length) {
    return res.status(400).json({ message: Object.values(errors)[0], errors })
  }

  try {
    const [existing] = await pool.query('SELECT id FROM candidates WHERE email = ?', [email.trim().toLowerCase()])
    if (existing.length) return res.status(409).json({ message: 'This email is already registered. Please sign in.' })

    const hash = await bcrypt.hash(password, 10)
    const [result] = await pool.query(
      'INSERT INTO candidates (full_name, email, phone, password_hash, gender, date_of_birth, address, education, field_of_study, skills, experience) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      [
        full_name.trim(),
        email.trim().toLowerCase(),
        phone?.trim() || null,
        hash,
        gender || null,
        date_of_birth || null,
        address?.trim() || null,
        education || null,
        field_of_study || null,
        skills?.trim() || null,
        Math.min(70, Math.max(0, parseInt(experience) || 0)),
      ]
    )
    res.status(201).json({ message: 'Account created successfully.', id: result.insertId })
    await log('user_registered', 'candidate', result.insertId, result.insertId, 'candidate', `New candidate registered: ${full_name} (${email})`)
  } catch (err) {
    console.error(err)
    res.status(500).json({ message: 'Server error.' })
  }
})

// ── Public: Login ─────────────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  const { email, password } = req.body
  if (!email || !password) return res.status(400).json({ message: 'Email and password required.' })
  try {
    const [rows] = await pool.query('SELECT * FROM candidates WHERE email = ? AND is_active = 1 LIMIT 1', [email])
    if (!rows.length) return res.status(401).json({ message: 'Invalid email or password, or your account has been deactivated.' })

    const candidate = rows[0]
    const match = await bcrypt.compare(password, candidate.password_hash)
    if (!match) return res.status(401).json({ message: 'Invalid email or password.' })

    const token = jwt.sign(
      { id: candidate.id, email: candidate.email, role: 'candidate', name: candidate.full_name, candidate_id: candidate.id },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    )

    res.json({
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
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// ── Candidate only: ALL open jobs (with match score if skills available) ──────
router.get('/all-jobs', auth(['candidate']), async (req, res) => {
  try {
    const [candRows] = await pool.query('SELECT * FROM candidates WHERE id = ?', [req.user.candidate_id])
    if (!candRows.length) return res.status(404).json({ message: 'Candidate not found.' })

    const c = candRows[0]

    // Return ALL jobs (open and closed) so candidates can see closed ones too
    const [jobs] = await pool.query("SELECT * FROM jobs ORDER BY status ASC, deadline ASC")

    const result = jobs.map(job => {
      const match = evaluateProfileAgainstJob(c, job)
      return {
        ...job,
        matchScore: match.matchScore,
        skillScore: match.skillScore,
        educationScore: match.educationScore,
        experienceScore: match.experienceScore,
        fieldOfStudyScore: match.fieldOfStudyScore,
        matchedSkills: match.matchedSkills,
        meetsRequirements: match.meetsRequirements,
        meetsEdu: match.meetsEducation,
        meetsExp: match.meetsExperience,
        meetsField: match.meetsFieldOfStudy,
      }
    }).sort((a, b) => {
      // Open jobs first, then closed
      if (a.status !== b.status) return a.status === 'open' ? -1 : 1
      return b.matchScore - a.matchScore
    })

    res.json(result)
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// ── Candidate only: matching jobs ─────────────────────────────────────────────
router.get('/jobs', auth(['candidate']), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM candidates WHERE id = ?', [req.user.candidate_id])
    if (!rows.length) return res.status(404).json({ message: 'Candidate not found.' })

    const c = rows[0]

    const [jobs] = await pool.query(
      "SELECT * FROM jobs WHERE status = 'open' AND deadline >= NOW() ORDER BY deadline ASC"
    )

    const matched = jobs.map(job => {
      const match = evaluateProfileAgainstJob(c, job)
      return {
        ...job,
        matchScore: match.matchScore,
        skillScore: match.skillScore,
        educationScore: match.educationScore,
        experienceScore: match.experienceScore,
        fieldOfStudyScore: match.fieldOfStudyScore,
        matchedSkills: match.matchedSkills,
        meetsRequirements: match.meetsRequirements,
        meetsEdu: match.meetsEducation,
        meetsExp: match.meetsExperience,
        meetsField: match.meetsFieldOfStudy,
      }
    }).filter(j => j.meetsRequirements)
      .sort((a, b) => b.matchScore - a.matchScore)

    res.json(matched)
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// ── Candidate only: stats ─────────────────────────────────────────────────────
router.get('/stats', auth(['candidate']), async (req, res) => {
  try {
    const [[{ total }]]           = await pool.query('SELECT COUNT(*) as total FROM applications WHERE candidate_id = ?', [req.user.candidate_id])
    const [[{ shortlisted }]]     = await pool.query("SELECT COUNT(*) as shortlisted FROM applications WHERE candidate_id = ? AND status = 'shortlisted'", [req.user.candidate_id])
    const [[{ not_shortlisted }]] = await pool.query("SELECT COUNT(*) as not_shortlisted FROM applications WHERE candidate_id = ? AND status = 'not_shortlisted'", [req.user.candidate_id])
    const [[{ notified }]]        = await pool.query('SELECT COUNT(*) as notified FROM notifications WHERE candidate_id = ?', [req.user.candidate_id])
    res.json({ total, shortlisted, not_shortlisted, notified })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// ── Candidate only: get own full profile ─────────────────────────────────────
router.get('/me/profile', auth(['candidate']), async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, full_name, email, phone, gender, address, date_of_birth, education, skills, experience, resume_path FROM candidates WHERE id = ?',
      [req.user.candidate_id]
    )
    if (!rows.length) return res.status(404).json({ message: 'Candidate not found.' })
    res.json(rows[0])
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// ── Candidate only: profile completeness score ────────────────────────────────
router.get('/me/completeness', auth(['candidate']), async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT full_name, education, skills, resume_path, experience FROM candidates WHERE id = ?',
      [req.user.candidate_id]
    )
    if (!rows.length) return res.status(404).json({ message: 'Candidate not found.' })
    const c = rows[0]
    const items = {
      education:   !!c.education,
      resume_path: !!c.resume_path,
    }
    const present = Object.values(items).filter(Boolean).length
    const score = Math.round((present / 2) * 100)
    res.json({ score, items })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// ── Candidate only: update own profile ───────────────────────────────────────
router.put('/me', auth(['candidate']), async (req, res) => {
  const { full_name, phone, gender, address, education, skills, experience } = req.body
  try {
    await pool.query(
      'UPDATE candidates SET full_name=?, phone=?, gender=?, address=?, education=?, skills=?, experience=? WHERE id=?',
      [full_name, phone, gender, address, education, skills, parseInt(experience) || 0, req.user.candidate_id]
    )
    res.json({ message: 'Profile updated.' })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// ── Candidate only: change own password ──────────────────────────────────────
router.put('/me/password', auth(['candidate']), async (req, res) => {
  const { old_password, new_password } = req.body
  try {
    const [rows] = await pool.query('SELECT password_hash FROM candidates WHERE id=?', [req.user.candidate_id])
    const match = await bcrypt.compare(old_password, rows[0].password_hash)
    if (!match) return res.status(401).json({ message: 'Current password is incorrect.' })
    const hash = await bcrypt.hash(new_password, 10)
    await pool.query('UPDATE candidates SET password_hash=? WHERE id=?', [hash, req.user.candidate_id])
    res.json({ message: 'Password changed.' })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

module.exports = router
