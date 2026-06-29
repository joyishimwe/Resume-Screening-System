/**
 * Deadline Checker — runs every minute
 * When a job deadline passes, screens all pending applications using:
 *   1. Skill matching  — compares CV text against required skills
 *   2. Education check — verifies education level meets requirement
 *   3. Experience check — verifies years of experience
 *   4. ML model        — Random Forest shortlisting classifier
 *
 * Final decision: weighted composite of all four signals.
 * Shortlisted if composite score >= threshold (0.45).
 */
const pool   = require('../db/connection')
const { sendShortlistEmail } = require('../utils/email')
const { fieldOfStudyMatchPercent } = require('../utils/requirementMatch')
const ML_API = process.env.ML_API_URL || 'http://localhost:5001'

const EDU_RANK = { high_school: 1, a2: 2, diploma: 3, bachelor: 4, master: 5, phd: 6 }

function normaliseEdu(text) {
  if (!text) return null
  const t = text.toLowerCase()
  if (t.includes('phd') || t.includes('ph.d') || t.includes('doctor')) return 'phd'
  if (t.includes('master') || t.includes('m.sc') || t.includes('msc') || t.includes('mba')) return 'master'
  if (t.includes('bachelor') || t.includes('b.sc') || t.includes('bsc') || t.includes('undergraduate') || t.includes('degree') || t.includes('a0')) return 'bachelor'
  if (t.includes('diploma') || t.includes('associate') || t.includes('hnd') || t.includes('a1') || t.includes('tvet')) return 'diploma'
  if (t === 'a2' || t.includes('a2') || t.includes('advanced secondary')) return 'a2'
  if (t.includes('high school') || t.includes('secondary') || t.includes('a-level') || t.includes('o-level')) return 'high_school'
  if (EDU_RANK[t.trim()]) return t.trim()
  return null
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function normalise(text) {
  if (!text) return ''
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * Skill match score: what fraction of required skills appear in the CV text.
 * Uses synonym matching so "API development" matches "REST APIs" etc.
 */
function skillMatchScore(resumeText, requiredSkillsStr) {
  if (!resumeText || !requiredSkillsStr) return 0
  const cvNorm = normalise(resumeText)
  const required = requiredSkillsStr.split(',').map(s => normalise(s.trim())).filter(Boolean)
  if (!required.length) return 1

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
    if (cvNorm.includes(skillNorm)) { matched++; continue }
    const synonyms = SYNONYMS[skillNorm] || []
    if (synonyms.some(s => cvNorm.includes(s))) { matched++; continue }
    const words = skillNorm.split(' ').filter(w => w.length > 2)
    if (words.length > 1 && words.every(w => cvNorm.includes(w))) matched++
  }
  return matched / required.length
}

/**
 * Education score: 1 if candidate meets or exceeds requirement, else partial credit.
 */
function educationScore(candidateEdu, requiredEdu) {
  const cRank = EDU_RANK[normaliseEdu(candidateEdu)] || 0
  const rRank = EDU_RANK[normaliseEdu(requiredEdu)]  || 0
  if (!rRank) return 1          // no requirement specified
  if (cRank >= rRank) return 1  // meets or exceeds
  return cRank / rRank          // partial credit
}

/**
 * Experience score: 1 if candidate has enough years, else partial.
 * Also extracts experience from CV text if candidate.experience is 0.
 */
function experienceScore(candidateExp, requiredExp, resumeText) {
  let cExp = parseInt(candidateExp) || 0

  // If no experience set in profile, try to extract from CV text
  if (cExp === 0 && resumeText) {
    cExp = extractExperienceFromText(resumeText)
  }

  const rExp = parseInt(requiredExp) || 0
  if (!rExp) return 1
  if (cExp >= rExp) return 1
  return cExp / rExp
}

function extractExperienceFromText(text) {
  if (!text) return 0
  const currentYear = new Date().getFullYear()

  // Explicit patterns first
  const explicitPatterns = [
    /(\d+)\s*\+?\s*years?\s+(?:of\s+)?(?:work\s+|professional\s+)?experience/i,
    /(?:over|more\s+than|approximately)\s+(\d+)\s*years?/i,
    /experience[:\s]+(\d+)\s*\+?\s*years?/i,
    /(\d+)\s*\+?\s*yrs?\s+(?:of\s+)?experience/i,
    /for\s+(?:the\s+past\s+)?(\d+)\s*years?/i,
  ]
  for (const p of explicitPatterns) {
    const m = text.match(p)
    if (m) {
      const val = parseInt(m[1])
      if (val > 0 && val < 50) return val
    }
  }

  // Date ranges
  const MONTHS = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december'
  const fullDateRangeRegex = new RegExp(
    `(?:${MONTHS})[.,]?\\s*(\\d{4})\\s*[-–—to]+\\s*((?:${MONTHS})[.,]?\\s*\\d{4}|present|now|current)`,
    'gi'
  )
  const yearOnlyRangeRegex = /(\d{4})\s*[-–—]\s*(\d{4}|present|now|current)/gi

  const ranges = []
  let match
  while ((match = fullDateRangeRegex.exec(text)) !== null) {
    const startYear = parseInt(match[1])
    const endStr = match[2]
    let endYear = currentYear
    if (!/present|now|current/i.test(endStr)) {
      const ym = endStr.match(/\d{4}/)
      if (ym) endYear = parseInt(ym[0])
    }
    if (startYear >= 1980 && startYear <= currentYear && endYear >= startYear) {
      ranges.push({ start: startYear, end: endYear })
    }
  }
  if (ranges.length === 0) {
    while ((match = yearOnlyRangeRegex.exec(text)) !== null) {
      const startYear = parseInt(match[1])
      const endStr = match[2]
      let endYear = currentYear
      if (!/present|now|current/i.test(endStr)) endYear = parseInt(endStr)
      if (startYear >= 1980 && startYear <= currentYear && endYear >= startYear) {
        ranges.push({ start: startYear, end: endYear })
      }
    }
  }
  if (ranges.length > 0) {
    ranges.sort((a, b) => a.start - b.start)
    const merged = [ranges[0]]
    for (let i = 1; i < ranges.length; i++) {
      const last = merged[merged.length - 1]
      if (ranges[i].start <= last.end) last.end = Math.max(last.end, ranges[i].end)
      else merged.push(ranges[i])
    }
    let total = 0
    for (const r of merged) total += (r.end - r.start)
    if (total > 0 && total < 50) return total
  }

  const sinceMatch = text.match(/(?:since|from)\s+(20\d{2}|19\d{2})/i)
  if (sinceMatch) {
    const years = currentYear - parseInt(sinceMatch[1])
    if (years > 0 && years < 40) return years
  }
  return 0
}

// ── Main screening function ───────────────────────────────────────────────────

async function screenJob(job) {
  // Fetch pending applications with candidate profile data
  const [apps] = await pool.query(
    `SELECT a.id, a.resume_text, a.candidate_id,
            c.skills AS candidate_skills, c.education, c.experience, c.field_of_study,
            c.resume_text AS c_resume_text
     FROM applications a
     JOIN candidates c ON a.candidate_id = c.id
     WHERE a.job_id = ? AND a.status = 'pending'`,
    [job.id]
  )

  if (!apps.length) return { screened: 0, shortlisted: 0, rejected: 0 }

  // For any app missing resume_text, try loading from CV analysis JSON
  const fs   = require('fs')
  const path = require('path')
  for (const app of apps) {
    if (!app.resume_text || app.resume_text.length < 20) {
      // Try candidate's own resume_text column first
      if (app.c_resume_text && app.c_resume_text.length > 20) {
        app.resume_text = app.c_resume_text
      } else {
        // Fall back to saved CV analysis JSON
        try {
          const analysisPath = path.join(__dirname, '../uploads/cv_analysis', `candidate_${app.candidate_id}.json`)
          if (fs.existsSync(analysisPath)) {
            const analysis = JSON.parse(fs.readFileSync(analysisPath, 'utf8'))
            if (analysis.cv_text && analysis.cv_text.length > 20) {
              app.resume_text = analysis.cv_text
            } else if (analysis.cv_text_preview && analysis.cv_text_preview.length > 20) {
              app.resume_text = analysis.cv_text_preview
            }
          }
        } catch {}
      }
    }
  }

  // Try ML API for batch scoring (optional — falls back to rule-based if offline)
  let mlResults = {}
  try {
    const screenable = apps.filter(a => a.resume_text && a.resume_text.length > 10)
    if (screenable.length > 0) {
      const payload = screenable.map(a => ({
        id:              a.id,
        resume_text:     a.resume_text,
        job_title:       job.title,
        required_skills: job.required_skills,
      }))
      const mlRes = await fetch(`${ML_API}/screen-batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applications: payload }),
        signal: AbortSignal.timeout(5000),
      })
      if (mlRes.ok) {
        const mlData = await mlRes.json()
        for (const r of mlData.results) {
          mlResults[r.id] = r
        }
      }
    }
  } catch (mlErr) {
    console.warn('[DeadlineChecker] ML API unavailable, using rule-based scoring only:', mlErr.message)
  }

  let shortlisted = 0, rejected = 0

  for (const app of apps) {
    // ── 1. Skill match (weight: 50%) ──────────────────────────────────────────
    const skillScore = skillMatchScore(
      app.resume_text || app.candidate_skills || '',
      job.required_skills
    )

    // ── 2. Education match (weight: 20%) ──────────────────────────────────────
    const eduScore = educationScore(app.education, job.required_education)

    // ── 3. Experience match (weight: 18%) ─────────────────────────────────────
    const expScore = experienceScore(app.experience, job.required_experience, app.resume_text || app.c_resume_text || '')

    // ── 4. Field of study (weight: 14%) ───────────────────────────────────────
    const fieldScore = fieldOfStudyMatchPercent(app.field_of_study, job.required_field_of_study) / 100

    // ── 5. ML model score (weight: 10%) ───────────────────────────────────────
    const mlResult  = mlResults[app.id]
    const mlScore   = mlResult ? (mlResult.match_score / 100) : 0.5
    const mlWeight  = mlResult ? 0.10 : 0

    const baseWeight = mlResult ? 0.90 : 1.0
    const composite  = (
      skillScore * (0.40 * baseWeight) +
      eduScore   * (0.18 * baseWeight) +
      expScore   * (0.18 * baseWeight) +
      fieldScore * (0.14 * baseWeight) +
      mlScore    * mlWeight
    )

    // Shortlist threshold: 45% composite score
    const isShortlisted = composite >= 0.45

    const matchPct      = Math.round(composite * 100)
    const matchedSkills = getMatchedSkills(
      app.resume_text || app.candidate_skills || '',
      job.required_skills
    )

    const status = isShortlisted ? 'shortlisted' : 'not_shortlisted'
    if (isShortlisted) shortlisted++; else rejected++

    // ── Save results ──────────────────────────────────────────────────────────
    await pool.query(
      'UPDATE applications SET status=?, screened_at=NOW(), match_score=? WHERE id=?',
      [status, matchPct, app.id]
    )

    await pool.query(
      `INSERT INTO resume_features (application_id, matched_skills, match_confidence)
       VALUES (?,?,?)
       ON DUPLICATE KEY UPDATE matched_skills=VALUES(matched_skills), match_confidence=VALUES(match_confidence)`,
      [app.id, matchedSkills.join(', '), matchPct]
    )

    const note = [
      `Composite: ${matchPct}%`,
      `Skills: ${Math.round(skillScore*100)}%`,
      `Education: ${Math.round(eduScore*100)}%`,
      `Experience: ${Math.round(expScore*100)}%`,
      `Field: ${Math.round(fieldScore*100)}%`,
      mlResult ? `ML: ${Math.round(mlScore*100)}%` : 'ML: offline',
    ].join(' | ')

    await pool.query(
      `INSERT INTO screening_logs (application_id, action, note) VALUES (?,?,?)`,
      [app.id, isShortlisted ? 'shortlisted' : 'rejected', note]
    )

    // ── Notification + email ──────────────────────────────────────────────────
    const [candRows] = await pool.query(
      `SELECT c.full_name, c.email
       FROM candidates c WHERE c.id = ?`,
      [app.candidate_id]
    )
    if (candRows.length) {
      const { full_name, email } = candRows[0]

      const skillPct = Math.round(skillScore * 100)
      const eduPct   = Math.round(eduScore   * 100)
      const expPct   = Math.round(expScore   * 100)
      const fieldPct = Math.round(fieldScore * 100)
      const mlPct    = mlResult ? Math.round(mlScore * 100) : null

      const notifTitle = isShortlisted
        ? `🎉 Shortlisted: ${job.title}`
        : `❌ Not Shortlisted: ${job.title}`

      const notifMessage = isShortlisted
        ? `Congratulations ${full_name}! You have been shortlisted for "${job.title}". ` +
          `Your CV matched ${matchPct}% of the job requirements ` +
          `(Skills: ${skillPct}%, Education: ${eduPct}%, Experience: ${expPct}%, Field: ${fieldPct}%).`
        : `Your application for "${job.title}" was reviewed. ` +
          `Your CV matched ${matchPct}% of the requirements ` +
          `(Skills: ${skillPct}%, Education: ${eduPct}%, Experience: ${expPct}%, Field: ${fieldPct}%). ` +
          `The minimum required is 45%.`

      await pool.query(
        `INSERT INTO notifications (candidate_id, type, title, message, job_id)
         VALUES (?, ?, ?, ?, ?)`,
        [app.candidate_id, isShortlisted ? 'shortlisted' : 'not_shortlisted',
         notifTitle, notifMessage, job.id]
      )

      // Send notification email
      sendShortlistEmail(
        email, full_name, job.title, isShortlisted
      ).catch(() => {})
    }
  }

  // Mark job as closed
  await pool.query("UPDATE jobs SET status='closed' WHERE id=?", [job.id])

  return { screened: apps.length, shortlisted, rejected }
}

/**
 * Returns list of required skills found in the CV text.
 */
function getMatchedSkills(resumeText, requiredSkillsStr) {
  if (!resumeText || !requiredSkillsStr) return []
  const cvNorm   = normalise(resumeText)
  const required = requiredSkillsStr.split(',').map(s => s.trim()).filter(Boolean)
  return required.filter(skill => cvNorm.includes(normalise(skill)))
}

/**
 * Returns list of required skills NOT found in the CV text.
 */
function getMissingSkills(resumeText, requiredSkillsStr) {
  if (!resumeText || !requiredSkillsStr) return []
  const cvNorm   = normalise(resumeText)
  const required = requiredSkillsStr.split(',').map(s => s.trim()).filter(Boolean)
  return required.filter(skill => !cvNorm.includes(normalise(skill)))
}

// ── Deadline checker ──────────────────────────────────────────────────────────

async function checkDeadlines() {
  try {
    const [closed] = await pool.query(
      "UPDATE jobs SET status = 'closed' WHERE status = 'open' AND deadline < NOW()"
    )
    if (closed.affectedRows > 0) {
      console.log(`[DeadlineChecker] Auto-closed ${closed.affectedRows} expired job(s)`)
    }

    const [jobs] = await pool.query(
      `SELECT DISTINCT j.id, j.title, j.required_skills,
              j.required_education, j.required_experience, j.required_field_of_study
       FROM jobs j
       JOIN applications a ON a.job_id = j.id
       WHERE j.deadline < NOW()
         AND a.status = 'pending'`
    )

    if (!jobs.length) {
      console.log('[DeadlineChecker] No pending applications to screen.')
      return
    }

    console.log(`[DeadlineChecker] Screening ${jobs.length} job(s) with pending applications`)

    for (const job of jobs) {
      try {
        await pool.query("UPDATE jobs SET status='closed' WHERE id=?", [job.id])
        const result = await screenJob(job)
        console.log(
          `[DeadlineChecker] "${job.title}": ` +
          `screened=${result.screened}, shortlisted=${result.shortlisted}, rejected=${result.rejected}`
        )
      } catch (err) {
        console.error(`[DeadlineChecker] Failed for job "${job.title}": ${err.message}`)
      }
    }
  } catch (err) {
    console.error('[DeadlineChecker] Error:', err.message)
  }
}

function startDeadlineChecker() {
  console.log('[DeadlineChecker] Started — checking every minute')
  checkDeadlines()
  setInterval(checkDeadlines, 60 * 1000) // check every 1 minute
}

module.exports = { startDeadlineChecker, checkDeadlines }
