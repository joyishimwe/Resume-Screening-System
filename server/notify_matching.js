/**
 * Send job match notifications to all candidates for existing open jobs
 * Run: node server/notify_matching.js
 */
require('dotenv').config()
const pool = require('./db/connection')
const nodemailer = require('nodemailer')

const transporter = nodemailer.createTransport({
  host: process.env.MAIL_SERVER || 'smtp.gmail.com',
  port: parseInt(process.env.MAIL_PORT) || 587,
  secure: false,
  auth: { user: process.env.MAIL_USERNAME, pass: process.env.MAIL_PASSWORD },
})

function normalise(s) { return s ? s.toLowerCase().trim() : '' }

;(async () => {
  // Get all open jobs
  const [jobs] = await pool.query(
    "SELECT id, title, required_skills, location, deadline FROM jobs WHERE status='open' AND deadline >= NOW()"
  )
  console.log(`Found ${jobs.length} open job(s)\n`)

  // Get all active candidates with skills
  const [candidates] = await pool.query(
    "SELECT id, full_name, email, skills FROM candidates WHERE is_active=1 AND skills IS NOT NULL AND skills != ''"
  )
  console.log(`Found ${candidates.length} candidate(s) with skills\n`)

  let totalNotified = 0

  for (const job of jobs) {
    const reqSkills = job.required_skills.split(',').map(s => normalise(s)).filter(Boolean)
    console.log(`Job: "${job.title}" | Required: [${reqSkills.join(', ')}]`)

    for (const c of candidates) {
      const candSkills = c.skills.split(',').map(s => normalise(s)).filter(Boolean)
      const matched    = reqSkills.filter(s => candSkills.includes(s))
      const matchPct   = reqSkills.length ? Math.round((matched.length / reqSkills.length) * 100) : 0

      if (matchPct < 30) continue

      console.log(`  → ${c.full_name} (${c.email}): ${matchPct}% match [${matched.join(', ')}]`)

      // In-app notification
      await pool.query(
        `INSERT INTO notifications (candidate_id, type, title, message, job_id) VALUES (?,?,?,?,?)
         ON DUPLICATE KEY UPDATE created_at=created_at`,
        [c.id, 'info',
         `🆕 New Job: ${job.title}`,
         `A job matching your profile is available: "${job.title}" in ${job.location || 'N/A'}. Your skills match ${matchPct}%. Apply before ${job.deadline?.toISOString?.()?.split('T')[0] || job.deadline}!`,
         job.id]
      )

      // Email
      try {
        await transporter.sendMail({
          from: `"RSS - Resume Screening System" <${process.env.MAIL_USERNAME}>`,
          to: c.email,
          subject: `🆕 New Job Available — ${job.title}`,
          html: `
            <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.10);">
              <div style="background:#4f46e5;padding:24px 32px;text-align:center;">
                <div style="font-size:32px;margin-bottom:8px;">🆕</div>
                <h1 style="margin:0;color:#fff;font-size:20px;font-weight:800;">New Job Available!</h1>
              </div>
              <div style="background:#fff;padding:24px 32px;">
                <p style="font-size:15px;color:#333;">Hi <strong>${c.full_name}</strong>,</p>
                <p style="font-size:14px;color:#555;line-height:1.7;">A job matching your profile is available:</p>
                <div style="background:#f0f0ff;border-left:4px solid #4f46e5;border-radius:8px;padding:16px;margin:16px 0;">
                  <div style="font-size:18px;font-weight:800;color:#3730a3;margin-bottom:6px;">${job.title}</div>
                  ${job.location ? `<div style="font-size:13px;color:#555;">📍 ${job.location}</div>` : ''}
                  <div style="font-size:13px;color:#555;">📅 Deadline: ${job.deadline?.toISOString?.()?.split('T')[0] || job.deadline}</div>
                  <div style="font-size:13px;color:#4f46e5;font-weight:700;margin-top:8px;">🎯 Your skills match ${matchPct}% of requirements</div>
                  <div style="font-size:12px;color:#64748b;margin-top:4px;">Matched: ${matched.join(', ')}</div>
                </div>
                <p style="font-size:14px;color:#555;">Log in to apply before the deadline!</p>
              </div>
              <div style="background:#f8f9fa;padding:14px 32px;text-align:center;">
                <p style="margin:0;color:#9aa0a6;font-size:11px;">AI-Powered Resume Screening System - Musanze College 2026</p>
              </div>
            </div>
          `,
        })
        console.log(`    📧 Email sent to ${c.email}`)
        totalNotified++
      } catch (e) {
        console.warn(`    ❌ Email failed: ${e.message}`)
      }
    }
    console.log()
  }

  console.log(`Done. Total notifications sent: ${totalNotified}`)
  pool.end()
})().catch(e => { console.error(e); pool.end() })
