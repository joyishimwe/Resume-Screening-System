const express = require('express')
const pool    = require('../db/connection')
const auth    = require('../middleware/auth')

const router = express.Router()

// GET /api/notifications — all notifications for logged-in candidate
router.get('/', auth(['candidate']), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT n.*, j.title AS job_title
       FROM notifications n
       LEFT JOIN jobs j ON n.job_id = j.id
       WHERE n.candidate_id = ?
       ORDER BY n.created_at DESC`,
      [req.user.candidate_id]
    )
    res.json(rows)
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// PATCH /api/notifications/:id/read — mark notification as read
router.patch('/:id/read', auth(['candidate']), async (req, res) => {
  try {
    await pool.query(
      'UPDATE notifications SET is_read = 1 WHERE id = ? AND candidate_id = ?',
      [req.params.id, req.user.candidate_id]
    )
    res.json({ message: 'Marked as read.' })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

module.exports = router
