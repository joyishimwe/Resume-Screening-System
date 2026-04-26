const express = require('express')
const bcrypt  = require('bcryptjs')
const jwt     = require('jsonwebtoken')
const pool    = require('../db/connection')
const auth    = require('../middleware/auth')
const { log } = require('./audit')

const router = express.Router()

// ── Public: Register ──────────────────────────────────────────────────────────
router.post('/register', async (req, res) => {
  const { full_name, email, phone, password, gender, date_of_birth, address, education, skills, experience } = req.body
  if (!full_name || !email || !password) {
    return res.status(400).json({ message: 'Name, email and password are required.' })
  }
  try {
    const [existing] = await pool.query('SELECT id FROM candidates WHERE email = ?', [email])
    if (existing.length) return res.status(409).json({ message: 'Email already registered.' })

    const hash = await bcrypt.hash(password, 10)
    const [result] = await pool.query(
      'INSERT INTO candidates (full_name, email, phone, password_hash, gender, date_of_birth, address, education, skills, experience) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [full_name, email, phone || null, hash, gender || null, date_of_birth || null, address || null, education || null, skills || null, parseInt(experience) || 0]
    )
    res.status(201).json({ message: 'Account created.', id: result.insertId })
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
    const candidateSkills = c.skills ? c.skills.split(',').map(s => s.trim().toLowerCase()) : []
    const EDU_RANK = { high_school: 1, diploma: 2, bachelor: 3, master: 4, phd: 5 }
    const candidateEduRank = EDU_RANK[c.education] || 0

    const [jobs] = await pool.query("SELECT * FROM jobs WHERE status = 'open' ORDER BY deadline ASC")

    const result = jobs.map(job => {
      const reqSkills = job.required_skills.split(',').map(s => s.trim().toLowerCase())
      const matchedSkills = reqSkills.filter(s => candidateSkills.includes(s))
      const score = reqSkills.length ? Math.round((matchedSkills.length / reqSkills.length) * 100) : 0
      const meetsEdu = candidateEduRank >= (EDU_RANK[job.required_education] || 0)
      return { ...job, matchScore: score, matchedSkills, meetsEdu }
    }).sort((a, b) => b.matchScore - a.matchScore)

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
    const candidateSkills = c.skills ? c.skills.split(',').map(s => s.trim().toLowerCase()) : []
    const EDU_RANK = { high_school: 1, diploma: 2, bachelor: 3, master: 4, phd: 5 }
    const candidateEduRank = EDU_RANK[c.education] || 0

    const [jobs] = await pool.query("SELECT * FROM jobs WHERE status = 'open' ORDER BY deadline ASC")

    const matched = jobs.map(job => {
      const reqSkills = job.required_skills.split(',').map(s => s.trim().toLowerCase())
      const matchedSkills = reqSkills.filter(s => candidateSkills.includes(s))
      const score = Math.round((matchedSkills.length / reqSkills.length) * 100)
      const meetsEdu = candidateEduRank >= (EDU_RANK[job.required_education] || 0)
      return { ...job, matchScore: score, matchedSkills, meetsEdu }
    }).filter(j => j.matchedSkills.length > 0 && j.meetsEdu)
      .sort((a, b) => b.matchScore - a.matchScore)

    res.json(matched)
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// ── Candidate only: stats ─────────────────────────────────────────────────────
router.get('/stats', auth(['candidate']), async (req, res) => {
  try {
    const [[{ total }]]       = await pool.query('SELECT COUNT(*) as total FROM applications WHERE candidate_id = ?', [req.user.candidate_id])
    const [[{ shortlisted }]] = await pool.query("SELECT COUNT(*) as shortlisted FROM applications WHERE candidate_id = ? AND status = 'shortlisted'", [req.user.candidate_id])
    const [[{ notified }]]    = await pool.query('SELECT COUNT(*) as notified FROM notifications WHERE candidate_id = ?', [req.user.candidate_id])
    res.json({ total, shortlisted, notified })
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
      full_name:   !!c.full_name,
      education:   !!c.education,
      skills:      !!c.skills,
      resume_path: !!c.resume_path,
      experience:  (parseInt(c.experience) || 0) > 0,
    }
    const present = Object.values(items).filter(Boolean).length
    const score = Math.round((present / 5) * 100)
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
