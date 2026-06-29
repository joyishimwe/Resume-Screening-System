const express = require('express')
const pool    = require('../db/connection')
const auth    = require('../middleware/auth')
const { log } = require('./audit')
const { sendShortlistEmail, sendAutoApplyEmail } = require('../utils/email')

const ML_API = process.env.ML_API_URL || 'http://localhost:5001'
const EDU_RANK = { high_school: 1, a2: 2, diploma: 3, bachelor: 4, master: 5, phd: 6 }

// Normalize free-text education requirement to a rank key
function normaliseEdu(text) {
  if (!text) return null
  const t = text.toLowerCase()
  if (t.includes('phd') || t.includes('ph.d') || t.includes('doctor')) return 'phd'
  if (t.includes("master") || t.includes('m.sc') || t.includes('msc') || t.includes('mba')) return 'master'
  if (t.includes('bachelor') || t.includes('b.sc') || t.includes('bsc') || t.includes('undergraduate') || t.includes('degree') || t.includes('a0')) return 'bachelor'
  if (t.includes('diploma') || t.includes('associate') || t.includes('hnd') || t.includes('a1') || t.includes('tvet')) return 'diploma'
  if (t === 'a2' || t.includes('a2') || t.includes('advanced secondary')) return 'a2'
  if (t.includes('high school') || t.includes('secondary') || t.includes('a-level') || t.includes('o-level')) return 'high_school'
  // Already a key?
  if (EDU_RANK[t.trim()]) return t.trim()
  return null
}

const router = express.Router()

// ── Screening helpers (mirrors deadlineChecker logic) ─────────────────────────

function normalise(text) {
  if (!text) return ''
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
}

function skillMatchScore(resumeText, requiredSkillsStr) {
  if (!resumeText || !requiredSkillsStr) return 0
  const cv = normalise(resumeText)
  const required = requiredSkillsStr.split(',').map(s => normalise(s.trim())).filter(Boolean)
  if (!required.length) return 1

  // Synonym map — if CV has any of these, it counts as matching the key
  const SYNONYMS = {
    'api development': ['rest api', 'rest apis', 'api', 'restful', 'web api', 'backend api'],
    'node js':         ['node.js', 'nodejs', 'node'],
    'node.js':         ['nodejs', 'node js', 'node'],
    'rest apis':       ['rest api', 'restful api', 'api development', 'rest'],
    'react':           ['reactjs', 'react.js'],
    'vue':             ['vuejs', 'vue.js'],
    'postgresql':      ['postgres'],
    'mysql':           ['sql', 'mysql'],
    'javascript':      ['js', 'ecmascript'],
    'typescript':      ['ts'],
    'machine learning':['ml', 'deep learning'],
    'power bi':        ['powerbi', 'power-bi'],
    'scikit-learn':    ['sklearn', 'scikit learn'],
  }

  let matched = 0
  for (const skill of required) {
    const skillNorm = skill.replace(/[^a-z0-9\s]/g, ' ').trim()
    // Direct match
    if (cv.includes(skillNorm)) { matched++; continue }
    // Synonym match
    const synonyms = SYNONYMS[skillNorm] || []
    if (synonyms.some(s => cv.includes(s))) { matched++; continue }
    // Partial match — if skill words all appear in CV
    const words = skillNorm.split(' ').filter(w => w.length > 2)
    if (words.length > 1 && words.every(w => cv.includes(w))) { matched++ }
  }
  return matched / required.length
}

function educationScore(candidateEdu, requiredEdu) {
  const cRank = EDU_RANK[normaliseEdu(candidateEdu)] || 0
  const rRank = EDU_RANK[normaliseEdu(requiredEdu)]  || 0
  if (!rRank) return 1
  if (cRank >= rRank) return 1
  return cRank / rRank
}

function experienceScore(candidateExp, requiredExp) {
  const cExp = parseInt(candidateExp) || 0
  const rExp = parseInt(requiredExp)  || 0
  if (!rExp) return 1
  if (cExp >= rExp) return 1
  return cExp / rExp
}

function getMatchedSkills(resumeText, requiredSkillsStr) {
  if (!resumeText || !requiredSkillsStr) return []
  const cvNorm  = normalise(resumeText)
  const required = requiredSkillsStr.split(',').map(s => s.trim()).filter(Boolean)
  return required.filter(s => cvNorm.includes(normalise(s)))
}

function getMissingSkills(resumeText, requiredSkillsStr) {
  if (!resumeText || !requiredSkillsStr) return []
  const cvNorm  = normalise(resumeText)
  const required = requiredSkillsStr.split(',').map(s => s.trim()).filter(Boolean)
  return required.filter(s => !cvNorm.includes(normalise(s)))
}

/**
 * Screen a single application immediately and return the result.
 * Uses hybrid scoring: skill(50%) + education(20%) + experience(20%) + ML(10%)
 * Saves result to DB, sends email and in-app notification.
 * Returns the screening result object.
 */
async function screenAndNotify(appId, candidate, job) {
  const resumeText = candidate.resume_text || ''
  const noCV = !resumeText || resumeText.length < 20

  // ── Rule-based scores ───────────────────────────────────────────────────────
  const skillScore = noCV ? 0 : skillMatchScore(resumeText, job.required_skills)
  const eduScore   = educationScore(candidate.education, job.required_education)
  const expScore   = experienceScore(candidate.experience, job.required_experience)

  // ── ML score ────────────────────────────────────────────────────────────────
  let mlScore = 0.5, mlAvailable = false
  if (!noCV) {
    try {
      const mlRes = await fetch(`${ML_API}/screen-batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applications: [{
            id:              appId,
            resume_text:     resumeText,
            job_title:       job.title,
            required_skills: job.required_skills,
          }]
        }),
        signal: AbortSignal.timeout(8000),
      })
      if (mlRes.ok) {
        const mlData = await mlRes.json()
        const r = mlData.results?.[0]
        if (r) { mlScore = (r.match_score || 0) / 100; mlAvailable = true }
      }
    } catch { /* ML offline — use rule-based only */ }
  }

  // ── Composite score ─────────────────────────────────────────────────────────
  const baseW     = mlAvailable ? 0.90 : 1.0
  const mlW       = mlAvailable ? 0.10 : 0
  const composite = noCV ? 0 : (
    skillScore * (0.50 * baseW) +
    eduScore   * (0.20 * baseW) +
    expScore   * (0.20 * baseW) +
    mlScore    * mlW
  )

  const isShortlisted = !noCV && composite >= 0.45
  const matchPct      = Math.round(composite * 100)
  const skillPct      = Math.round(skillScore * 100)
  const eduPct        = Math.round(eduScore   * 100)
  const expPct        = Math.round(expScore   * 100)
  const mlPct         = mlAvailable ? Math.round(mlScore * 100) : null

  const matchedSkills = noCV ? [] : getMatchedSkills(resumeText, job.required_skills)
  const missingSkills = noCV ? [] : getMissingSkills(resumeText, job.required_skills)
  const status        = noCV ? 'pending' : (isShortlisted ? 'shortlisted' : 'not_shortlisted')

  // ── Save result ─────────────────────────────────────────────────────────────
  if (!noCV) {
    await pool.query(
      'UPDATE applications SET status=?, screened_at=NOW(), match_score=? WHERE id=?',
      [status, matchPct, appId]
    )

    await pool.query(
      `INSERT INTO resume_features (application_id, matched_skills, match_confidence)
       VALUES (?,?,?)
       ON DUPLICATE KEY UPDATE matched_skills=VALUES(matched_skills), match_confidence=VALUES(match_confidence)`,
      [appId, matchedSkills.join(', '), matchPct]
    )

    await pool.query(
      `INSERT INTO screening_logs (application_id, action, note) VALUES (?,?,?)`,
      [appId,
       isShortlisted ? 'shortlisted' : 'rejected',
       `Composite:${matchPct}% | Skills:${skillPct}% | Edu:${eduPct}% | Exp:${expPct}%${mlAvailable ? ` | ML:${mlPct}%` : ' | ML:offline'}`
      ]
    )

    // ── In-app notification ─────────────────────────────────────────────────
    const notifTitle = isShortlisted
      ? `🎉 Shortlisted: ${job.title}`
      : `❌ Not Shortlisted: ${job.title}`
    const notifMessage = isShortlisted
      ? `Congratulations ${candidate.full_name}! You have been shortlisted for "${job.title}". Match: ${matchPct}% (Skills: ${skillPct}%, Education: ${eduPct}%, Experience: ${expPct}%).`
      : `Your application for "${job.title}" was reviewed. Match: ${matchPct}% (Skills: ${skillPct}%, Education: ${eduPct}%, Experience: ${expPct}%). Minimum required: 45%.`

    await pool.query(
      `INSERT INTO notifications (candidate_id, type, title, message, job_id) VALUES (?,?,?,?,?)`,
      [candidate.id, isShortlisted ? 'shortlisted' : 'not_shortlisted', notifTitle, notifMessage, job.id]
    )

    // ── Email (fire-and-forget) ─────────────────────────────────────────────
    sendShortlistEmail(
      candidate.email, candidate.full_name, job.title, isShortlisted
    ).catch(() => {})

    console.log(`[Screening] App ${appId} → ${status} (${matchPct}%) — email queued to ${candidate.email}`)
  }

  return {
    screened:       !noCV,
    shortlisted:    isShortlisted,
    status,
    match_score:    matchPct,
    skill_score:    skillPct,
    education_score: eduPct,
    experience_score: expPct,
    ml_score:       mlPct,
    matched_skills: matchedSkills,
    missing_skills: missingSkills,
    no_cv:          noCV,
  }
}

// GET /api/applications — admin and recruiter see all applications
router.get('/', auth(['recruiter', 'admin']), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.*, c.full_name, c.email, c.phone, j.title AS job_title
       FROM applications a
       JOIN candidates c ON a.candidate_id = c.id
       JOIN jobs j ON a.job_id = j.id
       ORDER BY a.created_at DESC`
    )
    res.json(rows)
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// GET /api/applications/mine — candidate sees their own applications
router.get('/mine', auth(['candidate']), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.*, j.title AS job_title, j.location, j.deadline,
              rf.matched_skills, rf.match_confidence
       FROM applications a
       JOIN jobs j ON a.job_id = j.id
       LEFT JOIN resume_features rf ON rf.application_id = a.id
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

    // Fetch candidate profile (resume text + profile fields needed for scoring)
    const [candRows] = await pool.query(
      'SELECT id, full_name, email, resume_path, resume_text, education, experience FROM candidates WHERE id = ?',
      [req.user.candidate_id]
    )
    const candidate  = candRows[0] || {}
    const resumePath = candidate.resume_path || 'pending'

    // Use resume_text from DB; if empty, try reading from saved CV analysis JSON
    let resumeText = candidate.resume_text || ''
    if (!resumeText || resumeText.length < 20) {
      try {
        const fs   = require('fs')
        const path = require('path')
        const analysisPath = path.join(__dirname, '../uploads/cv_analysis', `candidate_${req.user.candidate_id}.json`)
        if (fs.existsSync(analysisPath)) {
          const analysis = JSON.parse(fs.readFileSync(analysisPath, 'utf8'))
          if (analysis.cv_text_preview && analysis.cv_text_preview.length > 20) {
            resumeText = analysis.cv_text_preview
          }
        }
      } catch {}
    }
    candidate.resume_text = resumeText

    // Fetch job details needed for scoring
    const [jobRows] = await pool.query(
      'SELECT id, title, required_skills, required_education, required_experience, location FROM jobs WHERE id = ?',
      [job_id]
    )
    if (!jobRows.length) return res.status(404).json({ message: 'Job not found.' })
    const job = jobRows[0]

    // Insert application — keep as PENDING until deadline passes
    const [result] = await pool.query(
      'INSERT INTO applications (candidate_id, job_id, resume_path, resume_text) VALUES (?,?,?,?)',
      [req.user.candidate_id, job_id, resumePath, resumeText || null]
    )
    const appId = result.insertId

    await log('application_submitted', 'application', appId, req.user.candidate_id, 'candidate',
      `Candidate id=${req.user.candidate_id} applied for job id=${job_id}`,
      req.headers['x-forwarded-for'] || req.socket?.remoteAddress)

    res.status(201).json({
      message: 'Application submitted. You will be notified after the job deadline.',
      id:      appId,
      screening: {
        screened:    false,
        status:      'pending',
        no_cv:       !resumeText || resumeText.length < 20,
        match_score: 0,
      },
    })

  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// POST /api/applications/rescreen — re-screen all pending applications for this candidate
router.post('/rescreen', auth(['candidate']), async (req, res) => {
  try {
    // Get all pending applications for this candidate
    const [pendingApps] = await pool.query(
      `SELECT a.id, a.resume_text, a.resume_path,
              c.id AS cid, c.full_name, c.email, c.education, c.experience, c.resume_text AS cv_text,
              j.id AS job_id, j.title, j.required_skills, j.required_education, j.required_experience, j.location
       FROM applications a
       JOIN candidates c ON a.candidate_id = c.id
       JOIN jobs j ON a.job_id = j.id
       WHERE a.candidate_id = ? AND a.status = 'pending'`,
      [req.user.candidate_id]
    )

    if (!pendingApps.length) return res.json({ rescreened: 0, results: [] })

    const results = []
    for (const row of pendingApps) {
      const candidate = {
        id: row.cid, full_name: row.full_name, email: row.email,
        education: row.education, experience: row.experience,
        resume_text: row.resume_text || row.cv_text || '',
      }
      const job = {
        id: row.job_id, title: row.title,
        required_skills: row.required_skills,
        required_education: row.required_education,
        required_experience: row.required_experience,
        location: row.location,
      }
      const result = await screenAndNotify(row.id, candidate, job)
      results.push({ app_id: row.id, job_title: row.title, ...result })
    }

    res.json({ rescreened: results.length, results })
  } catch (err) {
    console.error('[Rescreen] error:', err.message)
    res.status(500).json({ message: 'Rescreen failed: ' + err.message })
  }
})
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
