const nodemailer = require('nodemailer')
require('dotenv').config()

/**
 * Gmail SMTP transporter using credentials from .env
 * MAIL_USERNAME — Gmail address
 * MAIL_PASSWORD — Gmail App Password (not your regular password)
 *
 * To generate an App Password:
 *   1. Go to https://myaccount.google.com/security
 *   2. Enable 2-Step Verification
 *   3. Go to App Passwords → generate one for "Mail"
 *   4. Paste it as MAIL_PASSWORD in .env
 */
function getTransporter() {
  return nodemailer.createTransport({
    host:   process.env.MAIL_SERVER || 'smtp.gmail.com',
    port:   parseInt(process.env.MAIL_PORT) || 587,
    secure: false,   // TLS via STARTTLS
    auth: {
      user: process.env.MAIL_USERNAME,
      pass: process.env.MAIL_PASSWORD,
    },
  })
}

const FROM = `"Resume Screening System" <${process.env.MAIL_USERNAME}>`

// ── Auto-apply email ──────────────────────────────────────────────────────────
async function sendAutoApplyEmail(candidateEmail, candidateName, jobTitle, matchScore, jobLocation) {
  try {
    const transporter = getTransporter()
    await transporter.sendMail({
      from:    FROM,
      to:      candidateEmail,
      subject: `Auto-Applied: ${jobTitle} — ${matchScore}% Match`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;
                    border:1px solid #e0e0e0;border-radius:8px;">
          <h2 style="color:#1a73e8;">You've Been Auto-Applied!</h2>
          <p>Hi <strong>${candidateName}</strong>,</p>
          <p>Great news! Your CV was screened and matched the following job:</p>
          <div style="background:#f8f9fa;padding:16px;border-radius:6px;margin:16px 0;">
            <p style="margin:4px 0;"><strong>Position:</strong> ${jobTitle}</p>
            <p style="margin:4px 0;"><strong>Location:</strong> ${jobLocation || 'N/A'}</p>
            <p style="margin:4px 0;"><strong>Match Score:</strong>
              <span style="color:#1a73e8;font-weight:bold;">${matchScore}%</span></p>
          </div>
          <p>You have been automatically applied to this position.
             The recruiter will review your application after the job deadline.</p>
          <p style="color:#9aa0a6;font-size:12px;margin-top:24px;">
            This is an automated message from the Resume Screening System — INES Ruhengeri 2026.
          </p>
        </div>
      `,
    })
    console.log(`[Email] Auto-apply sent to ${candidateEmail} for "${jobTitle}"`)
  } catch (err) {
    console.error(`[Email] Failed to send auto-apply email to ${candidateEmail}:`, err.message)
  }
}

// ── Shortlist result email ─────────────────────────────────────────────────────
async function sendShortlistEmail(candidateEmail, candidateName, jobTitle, shortlisted) {
  try {
    const transporter = getTransporter()
    const subject = shortlisted
      ? `Congratulations! You are shortlisted for ${jobTitle}`
      : `Application Update: ${jobTitle}`

    const html = shortlisted
      ? `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;
                    border:1px solid #e0e0e0;border-radius:8px;">
          <h2 style="color:#34a853;">Congratulations, ${candidateName}!</h2>
          <p>We are pleased to inform you that you have been <strong>shortlisted</strong> for:</p>
          <div style="background:#f8f9fa;padding:16px;border-radius:6px;margin:16px 0;">
            <p style="margin:4px 0;"><strong>Position:</strong> ${jobTitle}</p>
          </div>
          <p>The recruiter will be in touch with you shortly regarding next steps.</p>
          <p style="color:#9aa0a6;font-size:12px;margin-top:24px;">
            This is an automated message from the Resume Screening System — INES Ruhengeri 2026.
          </p>
        </div>
      `
      : `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;
                    border:1px solid #e0e0e0;border-radius:8px;">
          <h2 style="color:#ea4335;">Application Update</h2>
          <p>Hi <strong>${candidateName}</strong>,</p>
          <p>Thank you for your interest. After careful review, we regret to inform you that
             you were <strong>not shortlisted</strong> for:</p>
          <div style="background:#f8f9fa;padding:16px;border-radius:6px;margin:16px 0;">
            <p style="margin:4px 0;"><strong>Position:</strong> ${jobTitle}</p>
          </div>
          <p>We encourage you to apply for future openings that match your profile.</p>
          <p style="color:#9aa0a6;font-size:12px;margin-top:24px;">
            This is an automated message from the Resume Screening System — INES Ruhengeri 2026.
          </p>
        </div>
      `

    await transporter.sendMail({ from: FROM, to: candidateEmail, subject, html })
    console.log(`[Email] Shortlist result (${shortlisted ? 'shortlisted' : 'not shortlisted'}) sent to ${candidateEmail}`)
  } catch (err) {
    console.error(`[Email] Failed to send shortlist email to ${candidateEmail}:`, err.message)
  }
}

module.exports = { sendAutoApplyEmail, sendShortlistEmail }
