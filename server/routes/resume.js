const express   = require('express')
const multer    = require('multer')
const path      = require('path')
const fs        = require('fs')
const pool      = require('../db/connection')
const auth      = require('../middleware/auth')
const pdfParse  = require('pdf-parse')
const mammoth   = require('mammoth')
const { sendAutoApplyEmail } = require('../utils/email')
const { log }   = require('./audit')

const ML_API = process.env.ML_API_URL || 'http://localhost:5001'

const router = express.Router()

// Ensure uploads folder exists
const uploadDir = path.join(__dirname, '../uploads/resumes')
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true })

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname)
    cb(null, `candidate_${req.user.candidate_id}_${Date.now()}${ext}`)
  },
})

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['.pdf', '.doc', '.docx']
    const ext = path.extname(file.originalname).toLowerCase()
    if (allowed.includes(ext)) cb(null, true)
    else cb(new Error('Only PDF, DOC, DOCX files are allowed.'))
  },
})

// Extract text from PDF or DOCX for ML model
async function extractText(filePath) {
  try {
    const ext = path.extname(filePath).toLowerCase()
    if (ext === '.pdf') {
      const buffer = fs.readFileSync(filePath)
      const data   = await pdfParse(buffer)
      return data.text || ''
    }
    if (ext === '.docx') {
      const result = await mammoth.extractRawText({ path: filePath })
      return result.value || ''
    }
    if (ext === '.doc') {
      // .doc (old binary format) — mammoth handles some .doc files too
      try {
        const result = await mammoth.extractRawText({ path: filePath })
        return result.value || ''
      } catch {
        return ''
      }
    }
    return ''
  } catch {
    return ''
  }
}

// POST /api/resume/upload
router.post('/upload', auth(['candidate']), upload.single('resume'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded.' })

  const filePath = `uploads/resumes/${req.file.filename}`
  const fullPath = path.join(__dirname, '..', filePath)

  try {
    // Delete old resume file if exists
    const [rows] = await pool.query('SELECT resume_path FROM candidates WHERE id = ?', [req.user.candidate_id])
    if (rows[0]?.resume_path) {
      const oldPath = path.join(__dirname, '..', rows[0].resume_path)
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath)
    }

    // Extract text for ML model
    const resumeText = await extractText(fullPath)

    // Save to candidates table
    await pool.query(
      'UPDATE candidates SET resume_path = ?, resume_text = ? WHERE id = ?',
      [filePath, resumeText, req.user.candidate_id]
    )

    await log('cv_uploaded', 'resume', req.user.candidate_id, req.user.candidate_id, 'candidate',
      `CV uploaded: ${req.file.filename} (${(req.file.size/1024).toFixed(0)}KB, text_extracted=${resumeText.length > 0})`,
      req.headers['x-forwarded-for'] || req.socket?.remoteAddress)

    // Sync to pending applications
    await pool.query(
      "UPDATE applications SET resume_path = ?, resume_text = ? WHERE candidate_id = ? AND status = 'pending'",
      [filePath, resumeText, req.user.candidate_id]
    )

    // ── Auto-screen against all open jobs ──
    const autoApplied = []
    if (resumeText.length > 0) {
      try {
        const [openJobs] = await pool.query(
          "SELECT id, title, required_skills, location FROM jobs WHERE status = 'open' AND deadline >= CURDATE()"
        )

        if (openJobs.length > 0) {
          // Get candidate info for email
          const [candRows] = await pool.query(
            'SELECT full_name, email FROM candidates WHERE id = ?',
            [req.user.candidate_id]
          )
          const candidate = candRows[0]

          const payload = openJobs.map(j => ({
            id:              j.id,  // id = job.id — used to match ML results back to the correct job (not an application id)
            job_title:       j.title,
            required_skills: j.required_skills,
            resume_text:     resumeText,
          }))

          const mlRes = await fetch(`${ML_API}/screen-batch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ applications: payload }),
          })

          if (mlRes.ok) {
            const mlData = await mlRes.json()
            for (const r of mlData.results) {
              const score = parseFloat(r.match_score) || 0
              if (score < 30) continue

              const job = openJobs.find(j => j.id === r.id)  // r.id = job.id (we passed job.id as id)
              if (!job) continue

              // Skip if already applied
              const [existing] = await pool.query(
                'SELECT id FROM applications WHERE candidate_id = ? AND job_id = ?',
                [req.user.candidate_id, job.id]
              )
              if (existing.length) continue

              // Insert application
              const [appResult] = await pool.query(
                `INSERT INTO applications (candidate_id, job_id, resume_path, resume_text, auto_applied, match_score)
                 VALUES (?, ?, ?, ?, 1, ?)`,
                [req.user.candidate_id, job.id, filePath, resumeText, score]
              )

              // Insert notification
              await pool.query(
                `INSERT INTO notifications (candidate_id, type, title, message, job_id)
                 VALUES (?, 'auto_applied', ?, ?, ?)`,
                [
                  req.user.candidate_id,
                  `Auto-Applied: ${job.title}`,
                  `Your CV matched ${job.title} with ${score.toFixed(0)}% match. You have been automatically applied.`,
                  job.id,
                ]
              )

              // Insert screening log
              await pool.query(
                `INSERT INTO screening_logs (application_id, action, note) VALUES (?, 'auto_applied', ?)`,
                [appResult.insertId, `Auto-applied on upload: ${score.toFixed(0)}% match`]
              )

              // Send email (non-blocking)
              if (candidate) {
                sendAutoApplyEmail(
                  candidate.email,
                  candidate.full_name,
                  job.title,
                  score.toFixed(0),
                  job.location
                ).catch(() => {})
              }

              autoApplied.push({ job_id: job.id, job_title: job.title, match_score: score })
            }
          }
        }
      } catch (mlErr) {
        console.error('Auto-screening error:', mlErr.message)
        // Don't fail the upload if ML screening fails
      }
    }

    res.json({
      message: 'Resume uploaded successfully.',
      resume_path: filePath,
      text_extracted: resumeText.length > 0,
      auto_applied: autoApplied,
      extracted: resumeText.length > 0 ? {        full_name:  extractName(resumeText),
        email:      extractEmail(resumeText),
        phone:      extractPhone(resumeText),
        skills:     extractSkills(resumeText).join(', '),
        education:  extractEducation(resumeText),
        experience: extractExperience(resumeText),
      } : null,
    })
  } catch (err) {
    console.error('Upload error:', err)
    res.status(500).json({ message: 'Server error: ' + err.message })
  }
})

// ── Helpers for extracting profile fields from resume text ──────────────────

function extractSkills(text) {
  const KNOWN_SKILLS = [
    'javascript','typescript','python','java','c++','c#','php','ruby','go','rust','swift','kotlin',
    'react','vue','angular','next.js','nuxt','svelte','node.js','express','django','flask','spring',
    'laravel','rails','fastapi','graphql','rest','html','css','sass','tailwind','bootstrap',
    'mysql','postgresql','mongodb','redis','sqlite','oracle','firebase','supabase',
    'aws','azure','gcp','docker','kubernetes','terraform','ansible','jenkins','github actions',
    'git','linux','bash','powershell','nginx','apache',
    'machine learning','deep learning','tensorflow','pytorch','scikit-learn','pandas','numpy',
    'data analysis','data science','nlp','computer vision','tableau','power bi',
    'figma','photoshop','illustrator','ui/ux','agile','scrum','jira','confluence',
    'excel','word','powerpoint','communication','leadership','teamwork','problem solving',
  ]
  const lower = text.toLowerCase()
  return KNOWN_SKILLS.filter(s => lower.includes(s))
}

function extractExperience(text) {
  // Look for patterns like "3 years", "5+ years", "2 yrs"
  const patterns = [
    /(\d+)\s*\+?\s*years?\s+(?:of\s+)?(?:work\s+)?experience/i,
    /experience[:\s]+(\d+)\s*\+?\s*years?/i,
    /(\d+)\s*\+?\s*yrs?\s+(?:of\s+)?experience/i,
  ]
  for (const p of patterns) {
    const m = text.match(p)
    if (m) return parseInt(m[1])
  }
  return 0
}

function extractEducation(text) {
  const lower = text.toLowerCase()
  if (lower.includes('ph.d') || lower.includes('phd') || lower.includes('doctor')) return 'phd'
  if (lower.includes("master's") || lower.includes('masters') || lower.includes('m.sc') || lower.includes('msc') || lower.includes('m.s.') || lower.includes('mba')) return 'master'
  if (lower.includes("bachelor's") || lower.includes('bachelor') || lower.includes('b.sc') || lower.includes('bsc') || lower.includes('b.s.') || lower.includes('b.a.') || lower.includes('undergraduate')) return 'bachelor'
  if (lower.includes('diploma') || lower.includes('associate') || lower.includes('hnd')) return 'diploma'
  if (lower.includes('high school') || lower.includes('secondary school') || lower.includes('a-level') || lower.includes('o-level')) return 'high_school'
  return null
}

function extractName(text) {
  // First non-empty line is often the name
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
  for (const line of lines.slice(0, 5)) {
    // Skip lines that look like headers or emails
    if (line.length > 60) continue
    if (line.includes('@') || line.includes('http') || /^\d/.test(line)) continue
    if (/^[A-Z][a-z]+ [A-Z][a-z]+/.test(line)) return line
  }
  return null
}

function extractEmail(text) {
  const m = text.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/)
  return m ? m[0] : null
}

function extractPhone(text) {
  const m = text.match(/(?:\+?\d[\d\s\-().]{7,15}\d)/)
  return m ? m[0].trim() : null
}

// GET /api/resume/extracted — return parsed fields from the candidate's stored CV
router.get('/extracted', auth(['candidate']), async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT resume_text, full_name, email, phone, skills, education, experience FROM candidates WHERE id = ?',
      [req.user.candidate_id]
    )
    if (!rows.length) return res.status(404).json({ message: 'Candidate not found.' })

    const c = rows[0]
    const text = c.resume_text || ''

    const extracted = {
      full_name:  extractName(text)  || c.full_name  || '',
      email:      extractEmail(text) || c.email      || '',
      phone:      extractPhone(text) || c.phone      || '',
      skills:     extractSkills(text).join(', ') || c.skills || '',
      education:  extractEducation(text) || c.education || '',
      experience: extractExperience(text) || c.experience || 0,
    }

    res.json({ extracted, has_text: text.length > 0 })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

// GET /api/resume/status
router.get('/status', auth(['candidate']), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT resume_path FROM candidates WHERE id = ?', [req.user.candidate_id])
    res.json({
      has_resume: !!rows[0]?.resume_path,
      resume_path: rows[0]?.resume_path || null,
    })
  } catch (err) {
    res.status(500).json({ message: 'Server error.' })
  }
})

module.exports = router
