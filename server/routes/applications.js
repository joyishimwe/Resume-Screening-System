const express = require('express')
const pool    = require('../db/connection')
const auth    = require('../middleware/auth')
const { log } = require('./audit')

const router = express.Router()

// GET /api/applications — admin sees all applications; recruiter sees only their own jobs
router.get('/', auth(['recruiter', 'admin']), async (req, res) => {
  try {
    let rows
    if (req.user.role === 'admin') {
      // Admin: no WHERE filter — return applications for all jobs
      ;[rows] = await pool.query(
        `SELECT a.*, c.full_name, c.email, c.phone, j.title AS job_title
         FROM applications a
         JOIN candidates c ON a.candidate_id = c.id
         JOIN jobs j ON a.job_id = j.id
         ORDER BY a.created_at DESC`
      )
    } else {
      // Recruiter: only jobs they created
      ;[rows] = await pool.query(
        `SELECT a.*, c.full_name, c.email, c.phone, j.title AS job_title
         FROM applications a
         JOIN candidates c ON a.candidate_id = c.id
         JOIN jobs j ON a.job_id = j.id
         WHERE j.created_by = ?
         ORDER BY a.created_at DESC`,
        [req.user.id]
      )
    }
    res.json(rows)
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// GET /api/applications/mine — candidate sees their own applications
router.get('/mine', auth(['candidate']), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.*, j.title AS job_title, j.location, j.deadline
       FROM applications a
       JOIN jobs j ON a.job_id = j.id
       WHERE a.candidate_id = ?
       ORDER BY a.created_at DESC`,
      [req.user.candidate_id]
    )
    res.json(rows)
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// POST /api/applications — candidate applies
router.post('/', auth(['candidate']), async (req, res) => {
  const { job_id } = req.body
  if (!job_id) return res.status(400).json({ message: 'job_id is required.' })
  try {
    // Check duplicate
    const [existing] = await pool.query(
      'SELECT id FROM applications WHERE candidate_id = ? AND job_id = ?',
      [req.user.candidate_id, job_id]
    )
    if (existing.length) return res.status(409).json({ message: 'Already applied.' })

    // Fetch resume_path and resume_text from the candidate record so the
    // application row is ready for ML batch screening by the deadline checker
    const [candRows] = await pool.query(
      'SELECT resume_path, resume_text FROM candidates WHERE id = ?',
      [req.user.candidate_id]
    )
    const resumePath = candRows[0]?.resume_path || 'pending'
    const resumeText = candRows[0]?.resume_text || null

    const [result] = await pool.query(
      'INSERT INTO applications (candidate_id, job_id, resume_path, resume_text) VALUES (?,?,?,?)',
      [req.user.candidate_id, job_id, resumePath, resumeText]
    )
    await log('application_submitted', 'application', result.insertId, req.user.candidate_id, 'candidate',
      `Candidate id=${req.user.candidate_id} applied for job id=${job_id}`,
      req.headers['x-forwarded-for'] || req.socket?.remoteAddress)
    res.status(201).json({ message: 'Application submitted.', id: result.insertId })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// GET /api/applications/notifications — candidate notifications
router.get('/notifications', auth(['candidate']), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.id, a.status, a.screened_at, j.title AS job_title, j.deadline
       FROM applications a
       JOIN jobs j ON a.job_id = j.id
       WHERE a.candidate_id = ? AND a.status != 'pending'
       ORDER BY a.screened_at DESC`,
      [req.user.candidate_id]
    )
    res.json(rows)
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

module.exports = router
