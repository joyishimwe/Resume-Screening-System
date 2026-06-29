const pool = require('../db/connection')
const { sendJobMatchEmail } = require('./email')
const { evaluateProfileAgainstJob } = require('./requirementMatch')

function buildMatchMessage(jobTitle, matchPct) {
  const base = `There is another job available that matches your CV. You can apply for "${jobTitle}".`
  if (matchPct > 0) {
    return `${base} Your profile matches ${matchPct}% of the requirements (skills, education, experience, and field of study).`
  }
  return base
}

/**
 * Notify candidates whose profile matches job requirements (in-app + email).
 * @returns {Promise<number>} count of candidates notified
 */
async function notifyMatchingCandidates(job, options = {}) {
  const {
    skipIfApplied = true,
    logPrefix = '[Job Match]',
    onlyCandidateId = null,
    freshCandidate = null,
  } = options

  if (!job?.id || !job?.required_skills?.trim()) {
    console.warn(`${logPrefix} Skipped — missing job id or required_skills`)
    return 0
  }

  let candidateQuery = `SELECT id, full_name, email, resume_text, resume_path, skills,
      education, experience, field_of_study
     FROM candidates
     WHERE is_active = 1`
  const params = []

  if (onlyCandidateId != null) {
    candidateQuery += ' AND id = ?'
    params.push(Number(onlyCandidateId))
  } else {
    // Notify any active candidate who has either resume_text, resume_path, or skills set
    candidateQuery += ` AND (
         (resume_text IS NOT NULL AND CHAR_LENGTH(TRIM(resume_text)) >= 20)
         OR (resume_path IS NOT NULL AND resume_path != '')
         OR (skills IS NOT NULL AND TRIM(skills) != '')
       )`
  }

  const [candidates] = await pool.query(candidateQuery, params)

  let notified = 0
  const title = job.title || 'New position'
  const location = job.location || ''
  const deadline = job.deadline

  for (const c of candidates) {
    const fresh =
      freshCandidate && Number(c.id) === Number(onlyCandidateId) ? freshCandidate : null
    const candidate = fresh ? { ...c, ...fresh } : c

    const resumeText = fresh?.resume_text ?? candidate.resume_text
    const match = evaluateProfileAgainstJob(candidate, job, resumeText)

    if (!match.meetsRequirements) continue

    if (skipIfApplied) {
      const [applied] = await pool.query(
        'SELECT id FROM applications WHERE candidate_id = ? AND job_id = ? LIMIT 1',
        [c.id, job.id]
      )
      if (applied.length) continue
    }

    const [existing] = await pool.query(
      `SELECT id FROM notifications
       WHERE candidate_id = ? AND job_id = ? AND type = 'info'
         AND title LIKE 'New job match:%'
       LIMIT 1`,
      [c.id, job.id]
    )
    if (existing.length) continue

    const message = buildMatchMessage(title, match.matchScore)

    try {
      await pool.query(
        `INSERT INTO notifications (candidate_id, type, title, message, job_id) VALUES (?,?,?,?,?)`,
        [c.id, 'info', `New job match: ${title}`, message, job.id]
      )

      try {
        await sendJobMatchEmail(
          c.email,
          c.full_name,
          title,
          location,
          deadline,
          match.matchScore,
          message
        )
      } catch (emailErr) {
        console.warn(`${logPrefix} Email failed for ${c.email}:`, emailErr.message)
      }

      notified++
      console.log(`${logPrefix} → ${c.full_name} (${match.matchScore}% profile match)`)
    } catch (insertErr) {
      console.error(`${logPrefix} DB insert failed for candidate ${c.id}:`, insertErr.message)
    }
  }

  if (notified > 0) {
    console.log(`${logPrefix} Notified ${notified} candidate(s) about "${title}"`)
  } else {
    console.log(`${logPrefix} No matching candidates for "${title}" (checked ${candidates.length})`)
  }

  return notified
}

module.exports = {
  buildMatchMessage,
  notifyMatchingCandidates,
}
