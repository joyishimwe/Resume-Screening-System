const express = require('express')
const pool    = require('../db/connection')
const auth    = require('../middleware/auth')
const { log } = require('./audit')

const router = express.Router()

// GET /api/jobs — public, all open jobs
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT j.*, u.full_name AS recruiter_name
       FROM jobs j LEFT JOIN users u ON j.created_by = u.id
       ORDER BY j.created_at DESC`
    )
    res.json(rows)
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// GET /api/jobs/:id — public
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM jobs WHERE id = ?', [req.params.id])
    if (!rows.length) return res.status(404).json({ message: 'Job not found.' })
    res.json(rows[0])
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// POST /api/jobs — recruiter or admin posts a job
router.post('/', auth(['recruiter', 'admin']), async (req, res) => {
  const { title, description, required_skills, required_experience, required_education, location, job_type, deadline } = req.body
  if (!title?.trim() || !description?.trim() || !required_skills?.trim() || !deadline) {
    return res.status(400).json({ message: 'Title, description, skills and deadline are required.' })
  }
  // Deadline must be today or in the future
  if (new Date(deadline) < new Date(new Date().toDateString())) {
    return res.status(400).json({ message: 'Deadline must be today or a future date.' })
  }
  try {
    const [result] = await pool.query(
      'INSERT INTO jobs (title, description, required_skills, required_experience, required_education, location, job_type, deadline, created_by) VALUES (?,?,?,?,?,?,?,?,?)',
      [title, description, required_skills, required_experience || 0, required_education || '', location || '', job_type || 'full_time', deadline, req.user.id]
    )
    await log('job_created', 'job', result.insertId, req.user.id, req.user.role, `Job "${title}" posted by ${req.user.name || req.user.email}`)
    res.status(201).json({ message: 'Job posted.', id: result.insertId })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// PATCH /api/jobs/:id/status — recruiter (own jobs) or admin (any job)
router.patch('/:id/status', auth(['recruiter', 'admin']), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT created_by FROM jobs WHERE id = ?', [req.params.id])
    if (!rows.length) return res.status(404).json({ message: 'Job not found.' })
    if (req.user.role === 'recruiter' && rows[0].created_by !== req.user.id) {
      return res.status(403).json({ message: 'You can only update your own jobs.' })
    }
    await pool.query('UPDATE jobs SET status = ? WHERE id = ?', [req.body.status, req.params.id])
    res.json({ message: 'Status updated.' })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// PUT /api/jobs/:id — recruiter (own jobs) or admin (any job)
router.put('/:id', auth(['recruiter', 'admin']), async (req, res) => {
  const { title, description, required_skills, required_experience, required_education, location, job_type, deadline, status } = req.body
  try {
    const [rows] = await pool.query('SELECT created_by FROM jobs WHERE id = ?', [req.params.id])
    if (!rows.length) return res.status(404).json({ message: 'Job not found.' })
    if (req.user.role === 'recruiter' && rows[0].created_by !== req.user.id) {
      return res.status(403).json({ message: 'You can only edit your own jobs.' })
    }
    await pool.query(
      'UPDATE jobs SET title=?, description=?, required_skills=?, required_experience=?, required_education=?, location=?, job_type=?, deadline=?, status=? WHERE id=?',
      [title, description, required_skills, required_experience, required_education, location, job_type, deadline, status || 'open', req.params.id]
    )
    res.json({ message: 'Job updated.' })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// DELETE /api/jobs/:id — recruiter (own jobs) or admin (any job)
router.delete('/:id', auth(['recruiter', 'admin']), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT created_by FROM jobs WHERE id = ?', [req.params.id])
    if (!rows.length) return res.status(404).json({ message: 'Job not found.' })
    if (req.user.role === 'recruiter' && rows[0].created_by !== req.user.id) {
      return res.status(403).json({ message: 'You can only delete your own jobs.' })
    }
    await pool.query('DELETE FROM resume_features WHERE application_id IN (SELECT id FROM applications WHERE job_id=?)', [req.params.id])
    await pool.query('DELETE FROM screening_logs WHERE application_id IN (SELECT id FROM applications WHERE job_id=?)', [req.params.id])
    await pool.query('DELETE FROM applications WHERE job_id=?', [req.params.id])
    await pool.query('DELETE FROM jobs WHERE id=?', [req.params.id])
    await log('job_deleted', 'job', parseInt(req.params.id), req.user.id, req.user.role, `Job id=${req.params.id} deleted by ${req.user.name || req.user.email}`)
    res.json({ message: 'Job deleted.' })
  } catch (err) {
    console.error(err)
    res.status(500).json({ message: 'Server error.' })
  }
})

module.exports = router
