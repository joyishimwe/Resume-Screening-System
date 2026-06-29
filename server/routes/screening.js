const express = require('express')
const path    = require('path')
const fs      = require('fs')
const pool    = require('../db/connection')
const auth    = require('../middleware/auth')
const { sendShortlistEmail } = require('../utils/email')

const router = express.Router()
const ML_API = process.env.ML_API_URL || 'http://localhost:5001'

async function callML(endpoint, body) {
  const res = await fetch(`${ML_API}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`ML API error: ${res.status}`)
  return res.json()
}

// POST /api/screening/run/:job_id — screen all pending applications for a job
router.post('/run/:job_id', auth(['recruiter', 'admin']), async (req, res) => {
  const jobId = req.params.job_id
  try {
    // Get job details
    const [jobs] = await pool.query('SELECT * FROM jobs WHERE id = ?', [jobId])
    if (!jobs.length) return res.status(404).json({ message: 'Job not found.' })
    const job = jobs[0]

    // Get pending applications with resume text
    const [apps] = await pool.query(
      `SELECT a.id, a.resume_text, a.resume_path, a.candidate_id, c.full_name
       FROM applications a
       JOIN candidates c ON a.candidate_id = c.id
       WHERE a.job_id = ? AND a.status = 'pending'`,
      [jobId]
    )

    if (!apps.length) {
      return res.json({ message: 'No pending applications.', screened: 0 })
    }

    // For any application missing resume_text, try to re-extract from file
    for (const app of apps) {
      if (!app.resume_text && app.resume_path) {
        try {
          const fullPath = path.join(__dirname, '..', app.resume_path)
          if (fs.existsSync(fullPath)) {
            const ext = path.extname(fullPath).toLowerCase()
            let text = ''
            if (ext === '.pdf') {
              const pdfParse = require('pdf-parse')
              const data = await pdfParse(fs.readFileSync(fullPath))
              text = data.text || ''
            } else if (ext === '.docx' || ext === '.doc') {
              const mammoth = require('mammoth')
              const result  = await mammoth.extractRawText({ path: fullPath })
              text = result.value || ''
            }
            if (text) {
              app.resume_text = text
              await pool.query('UPDATE applications SET resume_text = ? WHERE id = ?', [text, app.id])
            }
          }
        } catch {}
      }
    }

    // Only screen applications that have text
    const screenable = apps.filter(a => a.resume_text)

    // Call ML batch screening
    const payload = screenable.map(a => ({
      id:              a.id,
      resume_text:     a.resume_text,
      job_title:       job.title,
      required_skills: job.required_skills,
    }))

    if (!payload.length) {
      return res.json({ message: 'No applications with extractable resume text.', screened: 0 })
    }

    const mlResult = await callML('/screen-batch', { applications: payload })

    // Update database with results
    let shortlisted = 0, rejected = 0
    for (const result of mlResult.results) {
      const status = result.shortlisted ? 'shortlisted' : 'not_shortlisted'
      if (result.shortlisted) shortlisted++; else rejected++

      await pool.query(
        'UPDATE applications SET status=?, screened_at=NOW() WHERE id=?',
        [status, result.id]
      )

      // Save to resume_features
      await pool.query(
        `INSERT INTO resume_features (application_id, matched_skills, match_confidence)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE matched_skills=VALUES(matched_skills), match_confidence=VALUES(match_confidence)`,
        [result.id, result.matched_skills?.join(', ') || '', result.match_score]
      )

      // Log
      await pool.query(
        `INSERT INTO screening_logs (application_id, action, note) VALUES (?, ?, ?)`,
        [result.id, result.shortlisted ? 'shortlisted' : 'rejected',
         `AI screening: ${result.match_score}% match, role=${result.predicted_role}`]
      )

      // Insert notification and send email (mirroring deadlineChecker logic)
      const [appRows] = await pool.query(
        `SELECT a.candidate_id, c.full_name, c.email
         FROM applications a
         JOIN candidates c ON a.candidate_id = c.id
         WHERE a.id = ?`,
        [result.id]
      )
      if (appRows.length) {
        const { candidate_id, full_name, email } = appRows[0]
        const notifType = result.shortlisted ? 'shortlisted' : 'not_shortlisted'
        const title = result.shortlisted
          ? `Shortlisted: ${job.title}`
          : `Not Shortlisted: ${job.title}`
        const message = result.shortlisted
          ? `Congratulations! You have been shortlisted for ${job.title}.`
          : `Your application for ${job.title} was reviewed and you were not shortlisted.`

        await pool.query(
          `INSERT INTO notifications (candidate_id, type, title, message, job_id)
           VALUES (?, ?, ?, ?, ?)`,
          [candidate_id, notifType, title, message, job.id]
        )

        // Fire-and-forget rich email with score breakdown
        sendShortlistEmail(
          email, full_name, job.title, result.shortlisted
        ).catch(() => {})
      }
    }

    res.json({
      message:     `Screening complete for "${job.title}"`,
      total:       apps.length,
      shortlisted,
      rejected,
    })
  } catch (err) {
    console.error('Screening error:', err.message)
    res.status(500).json({ message: 'Screening failed: ' + err.message })
  }
})

// GET /api/screening/status — ML API health
router.get('/status', auth(['recruiter', 'admin']), async (req, res) => {
  try {
    const r = await fetch(`${ML_API}/health`)
    const data = await r.json()
    res.json(data)
  } catch {
    res.status(503).json({ message: 'ML API is not running.' })
  }
})

// POST /api/screening/run-deadline-check — manually trigger deadline checker (admin only)
router.post('/run-deadline-check', auth(['admin']), async (req, res) => {
  try {
    const { checkDeadlines } = require('../jobs/deadlineChecker')
    await checkDeadlines()
    res.json({ message: 'Deadline check completed.' })
  } catch (err) {
    res.status(500).json({ message: 'Error: ' + err.message })
  }
})

// POST /api/screening/verify/:application_id — full model verification for one application
router.post('/verify/:application_id', auth(['recruiter', 'admin']), async (req, res) => {
  const appId = req.params.application_id
  try {
    const [rows] = await pool.query(
      `SELECT a.resume_text, a.resume_path, a.match_score, a.status,
              c.full_name, c.skills AS candidate_skills,
              j.title AS job_title, j.required_skills, j.required_experience, j.required_education
       FROM applications a
       JOIN candidates c ON a.candidate_id = c.id
       JOIN jobs j ON a.job_id = j.id
       WHERE a.id = ?`,
      [appId]
    )
    if (!rows.length) return res.status(404).json({ message: 'Application not found.' })

    const row = rows[0]
    let resumeText = row.resume_text || ''

    // If no stored text, try to re-extract from the file on disk
    if (!resumeText && row.resume_path) {
      try {
        const fullPath = path.join(__dirname, '..', row.resume_path)
        if (fs.existsSync(fullPath)) {
          const ext = path.extname(fullPath).toLowerCase()
          if (ext === '.pdf') {
            const pdfParse = require('pdf-parse')
            const buffer   = fs.readFileSync(fullPath)
            const data     = await pdfParse(buffer)
            resumeText     = data.text || ''
          } else if (ext === '.docx' || ext === '.doc') {
            const mammoth  = require('mammoth')
            const result   = await mammoth.extractRawText({ path: fullPath })
            resumeText     = result.value || ''
          }
          // If we got text, save it back so future calls are instant
          if (resumeText) {
            await pool.query(
              'UPDATE applications SET resume_text = ? WHERE id = ?',
              [resumeText, appId]
            )
            await pool.query(
              'UPDATE candidates SET resume_text = ? WHERE id = (SELECT candidate_id FROM applications WHERE id = ?)',
              [resumeText, appId]
            )
          }
        }
      } catch (extractErr) {
        console.error('Re-extraction error:', extractErr.message)
      }
    }

    if (!resumeText) {
      return res.status(422).json({
        message: 'No resume text could be extracted. The candidate\'s CV may be image-based or corrupted. Ask them to re-upload a text-based PDF or DOCX.',
      })
    }

    const mlRes = await fetch(`${ML_API}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resume_text:          resumeText,
        job_title:            row.job_title,
        required_skills:      row.required_skills,
        required_experience:  row.required_experience,
        required_education:   row.required_education,
        candidate_name:       row.full_name,
      }),
    })

    if (!mlRes.ok) {
      const err = await mlRes.json()
      return res.status(502).json({ message: 'ML API error: ' + (err.error || mlRes.status) })
    }

    const result = await mlRes.json()
    // Attach DB status for comparison
    result.db_status     = row.status
    result.db_match_score = row.match_score
    res.json(result)
  } catch (err) {
    console.error('Verify error:', err.message)
    res.status(500).json({ message: 'Verification failed: ' + err.message })
  }
})

module.exports = router
