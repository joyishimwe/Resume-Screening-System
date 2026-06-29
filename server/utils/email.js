const nodemailer = require('nodemailer')
require('dotenv').config()

function getTransporter() {
  return nodemailer.createTransport({
    host:   process.env.MAIL_SERVER || 'smtp.gmail.com',
    port:   parseInt(process.env.MAIL_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.MAIL_USERNAME,
      pass: process.env.MAIL_PASSWORD,
    },
  })
}

const FROM = `"AI Resume Screening System" <${process.env.MAIL_USERNAME}>`

// ── Shortlist notification — simple, no score breakdown ───────────────────────
async function sendShortlistEmail(candidateEmail, candidateName, jobTitle, shortlisted) {
  try {
    const transporter = getTransporter()

    const subject = shortlisted
      ? `🎉 You have been Shortlisted — ${jobTitle}`
      : `📋 Application Update — ${jobTitle}`

    const html = shortlisted ? `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;
                  border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.10);">
        <div style="background:#1a7f4b;padding:28px 32px;text-align:center;">
          <div style="font-size:48px;margin-bottom:8px;">🎉</div>
          <h1 style="margin:0;color:#fff;font-size:22px;font-weight:800;">Congratulations!</h1>
          <p style="margin:6px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">
            You have been shortlisted
          </p>
        </div>
        <div style="background:#fff;padding:28px 32px;">
          <p style="font-size:16px;color:#333;margin-top:0;">
            Dear <strong>${candidateName}</strong>,
          </p>
          <p style="font-size:15px;color:#555;line-height:1.7;">
            We are pleased to inform you that your application for the position of
            <strong style="color:#1a7f4b;">${jobTitle}</strong> has been reviewed
            and you have been <strong>shortlisted</strong>.
          </p>
          <div style="background:#d4edda;border-left:4px solid #1a7f4b;border-radius:8px;
                      padding:14px 18px;margin:20px 0;font-size:15px;color:#155724;font-weight:700;">
            ✅ STATUS: SHORTLISTED
          </div>
          <p style="font-size:14px;color:#555;line-height:1.7;">
            The recruiter will be in touch with you shortly regarding the next steps
            in the hiring process. Please ensure your contact details are up to date.
          </p>
          <p style="font-size:14px;color:#555;">Good luck! 🌟</p>
        </div>
        <div style="background:#f8f9fa;padding:14px 32px;text-align:center;">
          <p style="margin:0;color:#9aa0a6;font-size:11px;">
            AI-Powered Resume Screening System — Musanze College 2026<br>
            This is an automated notification. Please do not reply to this email.
          </p>
        </div>
      </div>
    ` : `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;
                  border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.10);">
        <div style="background:#c0392b;padding:28px 32px;text-align:center;">
          <div style="font-size:48px;margin-bottom:8px;">📋</div>
          <h1 style="margin:0;color:#fff;font-size:22px;font-weight:800;">Application Update</h1>
          <p style="margin:6px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">
            ${jobTitle}
          </p>
        </div>
        <div style="background:#fff;padding:28px 32px;">
          <p style="font-size:16px;color:#333;margin-top:0;">
            Dear <strong>${candidateName}</strong>,
          </p>
          <p style="font-size:15px;color:#555;line-height:1.7;">
            Thank you for applying for the position of
            <strong>${jobTitle}</strong>.
            After careful review of your application, we regret to inform you that
            you have <strong>not been shortlisted</strong> for this position.
          </p>
          <div style="background:#f8d7da;border-left:4px solid #c0392b;border-radius:8px;
                      padding:14px 18px;margin:20px 0;font-size:15px;color:#721c24;font-weight:700;">
            ❌ STATUS: NOT SHORTLISTED
          </div>
          <p style="font-size:14px;color:#555;line-height:1.7;">
            We appreciate your interest and encourage you to continue developing
            your skills and apply for future openings that match your profile.
          </p>
          <p style="font-size:14px;color:#555;">Thank you for your time and effort. 🙏</p>
        </div>
        <div style="background:#f8f9fa;padding:14px 32px;text-align:center;">
          <p style="margin:0;color:#9aa0a6;font-size:11px;">
            AI-Powered Resume Screening System — Musanze College 2026<br>
            This is an automated notification. Please do not reply to this email.
          </p>
        </div>
      </div>
    `

    await transporter.sendMail({ from: FROM, to: candidateEmail, subject, html })
    console.log(`[Email] Notification (${shortlisted ? 'SHORTLISTED' : 'NOT SHORTLISTED'}) sent to ${candidateEmail} for "${jobTitle}"`)
  } catch (err) {
    console.error(`[Email] Failed to send to ${candidateEmail}:`, err.message)
  }
}

// ── Application confirmation email ────────────────────────────────────────────
async function sendAutoApplyEmail(candidateEmail, candidateName, jobTitle, matchScore, jobLocation) {
  try {
    const transporter = getTransporter()
    await transporter.sendMail({
      from:    FROM,
      to:      candidateEmail,
      subject: `📩 Application Received — ${jobTitle}`,
      html: `
        <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;
                    border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.10);">
          <div style="background:#1a73e8;padding:28px 32px;text-align:center;">
            <div style="font-size:48px;margin-bottom:8px;">📩</div>
            <h1 style="margin:0;color:#fff;font-size:22px;font-weight:800;">Application Received</h1>
          </div>
          <div style="background:#fff;padding:28px 32px;">
            <p style="font-size:16px;color:#333;margin-top:0;">Dear <strong>${candidateName}</strong>,</p>
            <p style="font-size:15px;color:#555;line-height:1.7;">
              Your application for <strong>${jobTitle}</strong>
              ${jobLocation ? `in <strong>${jobLocation}</strong>` : ''}
              has been successfully received.
            </p>
            <p style="font-size:14px;color:#555;line-height:1.7;">
              You will receive another notification once your application has been reviewed.
            </p>
          </div>
          <div style="background:#f8f9fa;padding:14px 32px;text-align:center;">
            <p style="margin:0;color:#9aa0a6;font-size:11px;">
              AI-Powered Resume Screening System — INES Ruhengeri 2026<br>
              This is an automated notification. Please do not reply to this email.
            </p>
          </div>
        </div>
      `,
    })
    console.log(`[Email] Application confirmation sent to ${candidateEmail} for "${jobTitle}"`)
  } catch (err) {
    console.error(`[Email] Failed to send confirmation to ${candidateEmail}:`, err.message)
  }
}

// ── New job matches candidate CV ──────────────────────────────────────────────
async function sendJobMatchEmail(candidateEmail, candidateName, jobTitle, location, deadline, matchPct, message) {
  try {
    const transporter = getTransporter()
    const deadlineStr = deadline
      ? new Date(deadline).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
      : 'See portal'

    await transporter.sendMail({
      from: `"RSS - Resume Screening System" <${process.env.MAIL_USERNAME}>`,
      to: candidateEmail,
      subject: `New job match — ${jobTitle}`,
      html: `
        <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.10);">
          <div style="background:#e85d4c;padding:24px 32px;text-align:center;">
            <h1 style="margin:0;color:#fff;font-size:20px;font-weight:800;">New job for your CV</h1>
          </div>
          <div style="background:#fff;padding:24px 32px;">
            <p style="font-size:15px;color:#333;">Hi <strong>${candidateName}</strong>,</p>
            <p style="font-size:14px;color:#555;line-height:1.7;">${message}</p>
            <div style="background:#fdf0ee;border-left:4px solid #e85d4c;border-radius:8px;padding:16px;margin:16px 0;">
              <div style="font-size:18px;font-weight:800;color:#1a1a1a;margin-bottom:6px;">${jobTitle}</div>
              ${location ? `<div style="font-size:13px;color:#555;">📍 ${location}</div>` : ''}
              <div style="font-size:13px;color:#555;">📅 Deadline: ${deadlineStr}</div>
              ${matchPct > 0 ? `<div style="font-size:13px;color:#e85d4c;font-weight:700;margin-top:8px;">Skills match: ${matchPct}%</div>` : ''}
            </div>
            <p style="font-size:14px;color:#555;">Log in to your candidate portal to apply.</p>
          </div>
          <div style="background:#f8f9fa;padding:14px 32px;text-align:center;">
            <p style="margin:0;color:#9aa0a6;font-size:11px;">Resume Screening System · Musanze College · 2026</p>
          </div>
        </div>
      `,
    })
    console.log(`[Email] Job match notice sent to ${candidateEmail} for "${jobTitle}"`)
  } catch (err) {
    console.error(`[Email] Job match email failed for ${candidateEmail}:`, err.message)
    throw err
  }
}

module.exports = { sendAutoApplyEmail, sendShortlistEmail, sendJobMatchEmail }
