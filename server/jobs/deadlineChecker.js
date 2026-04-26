/**
 * Deadline Checker — runs every hour
 * Finds jobs whose deadline has passed and triggers AI screening
 * for all pending applications automatically.
 */
const pool   = require('../db/connection')
const { sendShortlistEmail } = require('../utils/email')
const ML_API = process.env.ML_API_URL || 'http://localhost:5001'

async function screenJob(job) {
  const [apps] = await pool.query(
    `SELECT a.id, a.resume_text, a.candidate_id
     FROM applications a
     WHERE a.job_id = ? AND a.status = 'pending' AND a.resume_text IS NOT NULL`,
    [job.id]
  )

  if (!apps.length) return { screened: 0 }

  const payload = apps.map(a => ({
    id:              a.id,  // id = application.id — used to update the correct application row after screening
    resume_text:     a.resume_text,
    job_title:       job.title,
    required_skills: job.required_skills,
  }))

  const res = await fetch(`${ML_API}/screen-batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ applications: payload }),
  })

  if (!res.ok) throw new Error(`ML API returned ${res.status}`)
  const result = await res.json()

  let shortlisted = 0, rejected = 0
  for (const r of result.results) {
    const status = r.shortlisted ? 'shortlisted' : 'not_shortlisted'
    if (r.shortlisted) shortlisted++; else rejected++

    await pool.query(
      'UPDATE applications SET status=?, screened_at=NOW() WHERE id=?',
      [status, r.id]
    )
    await pool.query(
      `INSERT INTO resume_features (application_id, matched_skills, match_confidence)
       VALUES (?,?,?)
       ON DUPLICATE KEY UPDATE matched_skills=VALUES(matched_skills), match_confidence=VALUES(match_confidence)`,
      [r.id, (r.matched_skills || []).join(', '), r.match_score]
    )
    await pool.query(
      `INSERT INTO screening_logs (application_id, action, note) VALUES (?,?,?)`,
      [r.id, r.shortlisted ? 'shortlisted' : 'rejected',
       `Auto AI screening: ${r.match_score}% match, role=${r.predicted_role}`]
    )

    // Get candidate info for notification + email
    const [appRows] = await pool.query(
      `SELECT a.candidate_id, c.full_name, c.email
       FROM applications a
       JOIN candidates c ON a.candidate_id = c.id
       WHERE a.id = ?`,
      [r.id]
    )
    if (appRows.length) {
      const { candidate_id, full_name, email } = appRows[0]
      const notifType = r.shortlisted ? 'shortlisted' : 'not_shortlisted'
      const title = r.shortlisted
        ? `Shortlisted: ${job.title}`
        : `Not Shortlisted: ${job.title}`
      const message = r.shortlisted
        ? `Congratulations! You have been shortlisted for ${job.title}.`
        : `Your application for ${job.title} was reviewed and you were not shortlisted.`

      await pool.query(
        `INSERT INTO notifications (candidate_id, type, title, message, job_id)
         VALUES (?, ?, ?, ?, ?)`,
        [candidate_id, notifType, title, message, job.id]
      )

      sendShortlistEmail(email, full_name, job.title, r.shortlisted).catch(() => {})
    }
  }

  // Mark job as closed after screening
  await pool.query("UPDATE jobs SET status='closed' WHERE id=?", [job.id])

  return { screened: apps.length, shortlisted, rejected }
}

async function checkDeadlines() {
  try {
    // Find open jobs whose deadline has passed and have pending applications
    const [jobs] = await pool.query(
      `SELECT DISTINCT j.id, j.title, j.required_skills
       FROM jobs j
       JOIN applications a ON a.job_id = j.id
       WHERE j.status = 'open'
         AND j.deadline < NOW()
         AND a.status = 'pending'`
    )

    if (!jobs.length) return

    console.log(`[DeadlineChecker] Found ${jobs.length} job(s) ready for AI screening`)

    for (const job of jobs) {
      try {
        const result = await screenJob(job)
        console.log(`[DeadlineChecker] "${job.title}": screened=${result.screened}, shortlisted=${result.shortlisted}, rejected=${result.rejected}`)
      } catch (err) {
        console.error(`[DeadlineChecker] Failed for job ${job.id}: ${err.message}`)
      }
    }
  } catch (err) {
    console.error('[DeadlineChecker] Error:', err.message)
  }
}

// Run every hour
function startDeadlineChecker() {
  console.log('[DeadlineChecker] Started — checking every hour')
  checkDeadlines() // run immediately on startup
  setInterval(checkDeadlines, 60 * 60 * 1000)
}

module.exports = { startDeadlineChecker, checkDeadlines }
