const express = require('express')
const pool    = require('../db/connection')
const auth    = require('../middleware/auth')
const { log } = require('./audit')
const { notifyMatchingCandidates } = require('../utils/jobMatchNotify')

const router = express.Router()

// GET /api/jobs — public, all jobs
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
  const { title, description, required_skills, required_experience, required_education, required_field_of_study, location, job_type, deadline } = req.body
  if (!title?.trim() || !description?.trim() || !required_skills?.trim() || !deadline) {
    return res.status(400).json({ message: 'Title, description, skills and deadline are required.' })
  }
  // Compare full datetime — deadline must be in the future (at least 1 minute from now)
  if (new Date(deadline) <= new Date()) {
    return res.status(400).json({ message: 'Deadline must be a future date and time.' })
  }
  try {
    // ── Duplicate check: block if same title already has an open job ──────────
    const [existing] = await pool.query(
      "SELECT id FROM jobs WHERE LOWER(TRIM(title)) = LOWER(TRIM(?)) AND status = 'open' AND deadline >= NOW()",
      [title.trim()]
    )
    if (existing.length) {
      return res.status(409).json({
        message: `A job titled "${title.trim()}" is already open. Please close or edit the existing job before posting a new one.`
      })
    }
    const [result] = await pool.query(
      'INSERT INTO jobs (title, description, required_skills, required_experience, required_education, required_field_of_study, location, job_type, deadline, created_by) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [title, description, required_skills, required_experience || 0, required_education || '', required_field_of_study || '', location || '', job_type || 'full_time', deadline, req.user.id]
    )
    await log('job_created', 'job', result.insertId, req.user.id, req.user.role, `Job "${title}" posted by ${req.user.name || req.user.email}`)

    const jobId = result.insertId
    try {
      await notifyMatchingCandidates(
        {
          id: jobId,
          title,
          required_skills,
          required_education: required_education || '',
          required_experience: required_experience || 0,
          required_field_of_study: required_field_of_study || '',
          location: location || '',
          deadline,
        },
        { logPrefix: '[New Job]' }
      )
    } catch (notifyErr) {
      console.error('[New Job] Notification error:', notifyErr.message, notifyErr.stack)
    }

    res.status(201).json({ message: 'Job posted.', id: jobId })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// PATCH /api/jobs/:id/status — any recruiter or admin
router.patch('/:id/status', auth(['recruiter', 'admin']), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id FROM jobs WHERE id = ?', [req.params.id])
    if (!rows.length) return res.status(404).json({ message: 'Job not found.' })
    await pool.query('UPDATE jobs SET status = ? WHERE id = ?', [req.body.status, req.params.id])
    res.json({ message: 'Status updated.' })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// PUT /api/jobs/:id — any recruiter or admin can edit
router.put('/:id', auth(['recruiter', 'admin']), async (req, res) => {
  const { title, description, required_skills, required_experience, required_education, required_field_of_study, location, job_type, deadline, status } = req.body
  try {
    const [rows] = await pool.query('SELECT id FROM jobs WHERE id = ?', [req.params.id])
    if (!rows.length) return res.status(404).json({ message: 'Job not found.' })

    // Auto-reopen: if new deadline is in the future (full datetime), set status to open
    const now = new Date()
    const deadlineDate = new Date(deadline)
    const deadlineIsFuture = deadlineDate > now

    let finalStatus = status || 'open'
    // If deadline is in the future and status wasn't explicitly set to closed, reopen
    if (deadlineIsFuture && status !== 'closed') {
      finalStatus = 'open'
    }
    // If deadline has already passed (to the second), force closed
    if (!deadlineIsFuture) {
      finalStatus = 'closed'
    }

    // Get old deadline to check if it changed
    const [oldJob] = await pool.query('SELECT deadline, title FROM jobs WHERE id = ?', [req.params.id])
    const oldDeadline = oldJob[0]?.deadline
    const jobTitle = oldJob[0]?.title || title
    const deadlineChanged = oldDeadline && new Date(oldDeadline).getTime() !== new Date(deadline).getTime()

    await pool.query(
      'UPDATE jobs SET title=?, description=?, required_skills=?, required_experience=?, required_education=?, required_field_of_study=?, location=?, job_type=?, deadline=?, status=? WHERE id=?',
      [title, description, required_skills, required_experience, required_education, required_field_of_study || '', location, job_type, deadline, finalStatus, req.params.id]
    )

    // Notify applicants if deadline was changed
    if (deadlineChanged) {
      try {
        const [applicants] = await pool.query(
          `SELECT a.candidate_id, c.full_name, c.email
           FROM applications a JOIN candidates c ON a.candidate_id = c.id
           WHERE a.job_id = ? AND a.status = 'pending'`,
          [req.params.id]
        )
        const newDeadlineStr = new Date(deadline).toLocaleString('en-GB', {
          dateStyle: 'medium', timeStyle: 'short'
        })
        const nodemailer = require('nodemailer')
        const transporter = nodemailer.createTransport({
          host: process.env.MAIL_SERVER || 'smtp.gmail.com',
          port: parseInt(process.env.MAIL_PORT) || 587,
          secure: false,
          auth: { user: process.env.MAIL_USERNAME, pass: process.env.MAIL_PASSWORD },
        })
        for (const applicant of applicants) {
          // In-app notification
          await pool.query(
            `INSERT INTO notifications (candidate_id, type, title, message, job_id) VALUES (?,?,?,?,?)`,
            [applicant.candidate_id, 'info',
             `Deadline updated: ${jobTitle}`,
             `The application deadline for "${jobTitle}" has been updated to ${newDeadlineStr}. Please make sure to complete your application before the new deadline.`,
             req.params.id]
          )
          // Email notification
          try {
            await transporter.sendMail({
              from: `"RSS - Resume Screening System" <${process.env.MAIL_USERNAME}>`,
              to: applicant.email,
              subject: `📅 Deadline Updated — ${jobTitle}`,
              html: `
                <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.10);">
                  <div style="background:#4f46e5;padding:24px 32px;text-align:center;">
                    <h1 style="margin:0;color:#fff;font-size:20px;font-weight:800;">📅 Deadline Updated</h1>
                  </div>
                  <div style="background:#fff;padding:24px 32px;">
                    <p style="font-size:15px;color:#333;">Hi <strong>${applicant.full_name}</strong>,</p>
                    <p style="font-size:14px;color:#555;line-height:1.7;">
                      The recruiter has updated the application deadline for the job you applied for:
                    </p>
                    <div style="background:#eef2ff;border-left:4px solid #4f46e5;border-radius:8px;padding:16px;margin:16px 0;">
                      <div style="font-size:17px;font-weight:800;color:#1a1a1a;margin-bottom:6px;">${jobTitle}</div>
                      <div style="font-size:14px;color:#4f46e5;font-weight:700;">New Deadline: ${newDeadlineStr}</div>
                    </div>
                    <p style="font-size:14px;color:#555;">The AI screening will run automatically after this new deadline passes. Your application remains active.</p>
                  </div>
                  <div style="background:#f8f9fa;padding:14px 32px;text-align:center;">
                    <p style="margin:0;color:#9aa0a6;font-size:11px;">Resume Screening System · Musanze College · 2026</p>
                  </div>
                </div>
              `
            })
          } catch (emailErr) {
            console.warn(`[Edit Job] Deadline email failed for ${applicant.email}:`, emailErr.message)
          }
        }
        if (applicants.length > 0) {
          console.log(`[Edit Job] Notified ${applicants.length} candidate(s) of deadline change for "${jobTitle}"`)
        }
      } catch (notifyErr) {
        console.warn('[Edit Job] Deadline notification error:', notifyErr.message)
      }
    }

    res.json({ message: 'Job updated.', status: finalStatus })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// DELETE /api/jobs/:id — any recruiter or admin can delete
router.delete('/:id', auth(['recruiter', 'admin']), async (req, res) => {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()

    const [rows] = await conn.query('SELECT id, title FROM jobs WHERE id = ?', [req.params.id])
    if (!rows.length) {
      await conn.rollback(); conn.release()
      return res.status(404).json({ message: 'Job not found.' })
    }
    const jobTitle = rows[0].title

    // Get all candidates who applied — to notify them
    const [applicants] = await conn.query(
      `SELECT a.candidate_id, c.full_name, c.email
       FROM applications a
       JOIN candidates c ON a.candidate_id = c.id
       WHERE a.job_id = ?`,
      [req.params.id]
    )

    // Delete in FK-safe order
    await conn.query('DELETE FROM resume_features WHERE application_id IN (SELECT id FROM applications WHERE job_id=?)', [req.params.id])
    await conn.query('DELETE FROM screening_logs WHERE application_id IN (SELECT id FROM applications WHERE job_id=?)', [req.params.id])
    await conn.query('DELETE FROM notifications WHERE job_id=?', [req.params.id])
    await conn.query('DELETE FROM applications WHERE job_id=?', [req.params.id])
    await conn.query('DELETE FROM jobs WHERE id=?', [req.params.id])

    await conn.commit()
    conn.release()

    // Notify affected candidates
    if (applicants.length > 0) {
      const { sendShortlistEmail } = require('../utils/email')
      const nodemailer = require('nodemailer')
      const transporter = nodemailer.createTransport({
        host: process.env.MAIL_SERVER || 'smtp.gmail.com',
        port: parseInt(process.env.MAIL_PORT) || 587,
        secure: false,
        auth: { user: process.env.MAIL_USERNAME, pass: process.env.MAIL_PASSWORD },
      })

      for (const applicant of applicants) {
        try {
          // In-app notification
          await pool.query(
            `INSERT INTO notifications (candidate_id, type, title, message, job_id) VALUES (?,?,?,?,?)`,
            [applicant.candidate_id, 'info',
             `Job Removed: ${jobTitle}`,
             `The job "${jobTitle}" has been removed by the recruiter. Your application has been cancelled.`,
             null]
          )
          // Email notification
          await transporter.sendMail({
            from: `"RSS - Resume Screening System" <${process.env.MAIL_USERNAME}>`,
            to: applicant.email,
            subject: `📋 Job Removed — ${jobTitle}`,
            html: `
              <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.10);">
                <div style="background:#64748b;padding:24px 32px;text-align:center;">
                  <h1 style="margin:0;color:#fff;font-size:20px;font-weight:800;">Job Posting Removed</h1>
                </div>
                <div style="background:#fff;padding:24px 32px;">
                  <p style="font-size:15px;color:#333;">Dear <strong>${applicant.full_name}</strong>,</p>
                  <p style="font-size:14px;color:#555;line-height:1.7;">
                    We regret to inform you that the job posting <strong>"${jobTitle}"</strong> has been removed by the recruiter.
                    Your application for this position has been cancelled.
                  </p>
                  <p style="font-size:14px;color:#555;">We encourage you to browse other available positions.</p>
                </div>
                <div style="background:#f8f9fa;padding:14px 32px;text-align:center;">
                  <p style="margin:0;color:#9aa0a6;font-size:11px;">AI-Powered Resume Screening System - Musanze College 2026</p>
                </div>
              </div>
            `,
          })
        } catch (emailErr) {
          console.warn(`[Job Delete] Failed to notify ${applicant.email}:`, emailErr.message)
        }
      }
      console.log(`[Job Delete] Notified ${applicants.length} candidate(s) about job "${jobTitle}" removal`)
    }

    await log('job_deleted', 'job', parseInt(req.params.id), req.user.id, req.user.role,
      `Job id=${req.params.id} deleted by ${req.user.name || req.user.email}`)

    res.json({ message: 'Job deleted successfully.', notified: applicants.length })
  } catch (err) {
    await conn.rollback()
    conn.release()
    console.error('Delete job error:', err.message, err.code)
    res.status(500).json({ message: 'Failed to delete job: ' + err.message })
  }
})

module.exports = router
