const express   = require('express')
const multer    = require('multer')
const path      = require('path')
const fs        = require('fs')
const pool      = require('../db/connection')
const auth      = require('../middleware/auth')
const pdfParseModule = require('pdf-parse')
const mammoth   = require('mammoth')
const { log }   = require('./audit')

// pdf-parse v1 exports a function directly; v2 exports { PDFParse }
const _pdfParseFn = typeof pdfParseModule === 'function'
  ? pdfParseModule
  : null
const _PDFParseClass = pdfParseModule?.PDFParse || null

const ML_API    = process.env.ML_API_URL || 'http://localhost:5001'
const ANALYSIS_DIR = path.join(__dirname, '../uploads/cv_analysis')
if (!fs.existsSync(ANALYSIS_DIR)) fs.mkdirSync(ANALYSIS_DIR, { recursive: true })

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
      let text = ''

      // Try pdf-parse v2 API first (PDFParse class)
      if (_PDFParseClass) {
        try {
          const parser = new _PDFParseClass({ data: buffer })
          const result = await parser.getText()
          text = result.text || ''
          // v2 adds page-joiner lines like "\n-- 1 of 1 --\n" — strip them
          text = text.replace(/\n--\s*\d+\s*of\s*\d+\s*--\n/g, '\n').trim()
        } catch (e) {
          console.warn('[PDF] v2 parse failed, trying v1:', e.message)
        }
      }

      // Fallback: pdf-parse v1 API (function call)
      if (!text && _pdfParseFn) {
        try {
          const data = await _pdfParseFn(buffer)
          text = data.text || ''
        } catch (e) {
          console.warn('[PDF] v1 parse failed:', e.message)
        }
      }

      return text
    }
    if (ext === '.docx') {
      const result = await mammoth.extractRawText({ path: filePath })
      return result.value || ''
    }
    if (ext === '.doc') {
      try {
        const result = await mammoth.extractRawText({ path: filePath })
        return result.value || ''
      } catch {
        return ''
      }
    }
    return ''
  } catch (err) {
    console.error('[extractText] error:', err.message)
    return ''
  }
}

// ── Resume Validation Module ─────────────────────────────────────────────────
// Detects if the uploaded document is a CV/resume or a non-resume document
// (lecture notes, reports, modules, assignments, etc.)
function validateIsResume(text) {
  if (!text || text.length < 100) {
    return { isResume: false, reason: 'The document appears to be empty or too short to be a CV.' }
  }

  const lower = text.toLowerCase()

  // ── MUST-HAVE resume structure sections ──────────────────────────────────
  // A real CV must contain at least 2 of these core resume sections
  const CORE_RESUME_SECTIONS = [
    /\b(work\s+experience|professional\s+experience|employment\s+history|work\s+history)\b/i,
    /\b(education|educational\s+background|academic\s+background|academic\s+qualifications?)\b/i,
    /\b(skills?|technical\s+skills?|core\s+competencies|key\s+skills?|areas\s+of\s+expertise)\b/i,
    /\b(objective|career\s+objective|professional\s+summary|profile\s+summary|personal\s+profile|summary)\b/i,
    /\b(certifications?|professional\s+certifications?|licenses?)\b/i,
    /\b(references?|referees?)\b/i,
    /\b(projects?|key\s+projects?|notable\s+projects?)\b/i,
    /\b(achievements?|accomplishments?|awards?|honors?)\b/i,
    /\b(curriculum\s+vitae|cv|resume)\b/i,
    /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/,  // email
    /(\+?[\d][\d\s\-().]{7,17}[\d])/,                       // phone number
  ]

  // ── Non-resume red flags ──────────────────────────────────────────────────
  const NON_RESUME_PATTERNS = [
    /chapter\s+\d+\s*[:\-]/i,
    /lecture\s+(notes?|slides?|material)/i,
    /module\s+(guide|outline|description|overview|content)/i,
    /table\s+of\s+contents/i,
    /learning\s+objectives?/i,
    /course\s+(outline|description|content|code)/i,
    /unit\s+\d+\s*[:\-]/i,
    /section\s+\d+\.\d+/i,
    /figure\s+\d+[\.\:]/i,
    /\bbibliography\b/i,
    /\babstract\b[\s\n]/i,
    /introduction\s+to\s+(database|algorithm|network|programming|computer)/i,
    /normalization|er\s+diagram|entity.relationship/i,
    /assignment\s+(brief|instructions|guidelines)/i,
    /submission\s+deadline/i,
    /student\s+(id|number)\s*:/i,
    /\b(lecturer|professor|instructor)\s*:/i,
    /marks?\s+allocation|grading\s+criteria/i,
    /prerequisite\s+courses?/i,
    /\bsyllabus\b/i,
    /exam\s+(questions?|paper)/i,
  ]

  // Count core resume sections found
  let resumeSectionCount = 0
  for (const pattern of CORE_RESUME_SECTIONS) {
    if (pattern.test(text)) resumeSectionCount++
  }

  // Count non-resume red flags
  let nonResumeScore = 0
  for (const pattern of NON_RESUME_PATTERNS) {
    if (pattern.test(text)) nonResumeScore++
  }

  // ── Decision logic ────────────────────────────────────────────────────────

  // Hard reject: strong non-resume signals
  if (nonResumeScore >= 3) {
    return {
      isResume: false,
      reason: 'The uploaded document does not appear to be a CV or resume. ' +
              'It looks like a lecture note, module guide, assignment, or academic report. ' +
              'Please upload your personal CV or resume document.',
    }
  }

  // Hard reject: document has almost no resume structure
  if (resumeSectionCount < 2) {
    return {
      isResume: false,
      reason: 'The uploaded document does not look like a CV or resume. ' +
              'A valid CV should contain sections such as Work Experience, Education, Skills, ' +
              'and contact information (email or phone number). ' +
              'Please upload your personal CV or resume.',
    }
  }

  // Soft reject: more non-resume signals than resume signals
  if (nonResumeScore >= 2 && nonResumeScore >= resumeSectionCount) {
    return {
      isResume: false,
      reason: 'The document you uploaded may not be a CV. ' +
              'It contains patterns typical of academic documents. ' +
              'Please make sure you are uploading your personal CV or resume.',
    }
  }

  return { isResume: true, resumeSectionCount, nonResumeScore }
}

// POST /api/resume/upload
router.post('/upload', auth(['candidate']), upload.single('resume'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded.' })

  const filePath = `uploads/resumes/${req.file.filename}`
  const fullPath = path.join(__dirname, '..', filePath)

  try {
    // Get candidate profile for identity verification
    const [rows] = await pool.query(
      'SELECT resume_path, full_name, email, phone FROM candidates WHERE id = ?',
      [req.user.candidate_id]
    )
    if (rows[0]?.resume_path) {
      const oldPath = path.join(__dirname, '..', rows[0].resume_path)
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath)
    }

    // Extract text for ML model
    const resumeText = await extractText(fullPath)

    // ── Resume Validation: reject non-resume documents ────────────────────
    if (resumeText.length > 100) {
      const validation = validateIsResume(resumeText)
      if (!validation.isResume) {
        if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath)
        return res.status(400).json({
          message: validation.reason,
          validation_failed: true,
        })
      }
    }

    // ── Identity Verification: CV must match candidate's registered info ──
    if (resumeText.length > 100 && rows[0]) {
      const candidate = rows[0]
      const textLower = resumeText.toLowerCase()
      let matchCount = 0
      const mismatches = []

      // Check name — at least first name or last name should appear in CV
      if (candidate.full_name) {
        const nameParts = candidate.full_name.toLowerCase().trim().split(/\s+/)
        const nameFound = nameParts.some(part => part.length >= 3 && textLower.includes(part))
        if (nameFound) matchCount++
        else mismatches.push('name')
      }

      // Check email — exact match (emails are unique identifiers)
      if (candidate.email) {
        if (textLower.includes(candidate.email.toLowerCase())) matchCount += 2
        else mismatches.push('email')
      }

      // Check phone — normalize and check
      if (candidate.phone) {
        const normPhone = candidate.phone.replace(/[\s\-().+]/g, '')
        const normText  = resumeText.replace(/[\s\-().+]/g, '')
        if (normPhone.length >= 7 && normText.includes(normPhone)) matchCount += 2
        else mismatches.push('phone')
      }

      // Reject if no identity match found at all (email or phone must match, or both name parts match)
      if (matchCount === 0 && mismatches.length >= 2) {
        if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath)
        return res.status(400).json({
          message: 'The uploaded CV does not appear to belong to your account. ' +
                   'Your registered name, email, and phone number were not found in the document. ' +
                   'Please upload your own personal CV.',
          identity_mismatch: true,
          mismatches,
        })
      }
    }

    let skillsCsv = extractSkills(resumeText).join(', ')

    await log('cv_uploaded', 'resume', req.user.candidate_id, req.user.candidate_id, 'candidate',
      `CV uploaded: ${req.file.filename} (${(req.file.size/1024).toFixed(0)}KB, text_extracted=${resumeText.length > 0})`,
      req.headers['x-forwarded-for'] || req.socket?.remoteAddress)

    // ── Call ML API to analyse the CV and save result as JSON ──────────────
    if (resumeText.length > 10) {
      try {
        const mlRes = await fetch(`${ML_API}/predict`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ resume_text: resumeText }),
        })
        if (mlRes.ok) {
          const mlData = await mlRes.json()
          if (Array.isArray(mlData.extracted_skills) && mlData.extracted_skills.length) {
            const merged = new Set([
              ...skillsCsv.split(',').map(s => s.trim().toLowerCase()).filter(Boolean),
              ...mlData.extracted_skills.map(s => String(s).trim().toLowerCase()).filter(Boolean),
            ])
            skillsCsv = [...merged].join(', ')
          }
          const analysis = {
            candidate_id:     req.user.candidate_id,
            cv_filename:      req.file.filename,
            analysed_at:      new Date().toISOString(),
            predicted_role:   mlData.predicted_role,
            role_confidence:  mlData.confidence,
            all_role_scores:  mlData.all_role_scores,
            extracted_skills: mlData.extracted_skills || [],
            // Rule-based extraction
            name_extracted:   extractName(resumeText),
            email_extracted:  extractEmail(resumeText),
            phone_extracted:  extractPhone(resumeText),
            education_extracted: extractEducation(resumeText),
            experience_extracted: extractExperience(resumeText),
            skills_extracted: extractSkills(resumeText),
            cv_text_length:   resumeText.length,
            cv_text_preview:  resumeText.slice(0, 500),
          }
          const analysisPath = path.join(ANALYSIS_DIR, `candidate_${req.user.candidate_id}.json`)
          fs.writeFileSync(analysisPath, JSON.stringify(analysis, null, 2), 'utf8')
          console.log(`[CV Analysis] Saved: candidate_${req.user.candidate_id}.json`)
        }
      } catch (mlErr) {
        console.warn('[CV Analysis] ML API unavailable, skipping analysis save:', mlErr.message)
      }
    }

    // Save CV path, text, and extracted skills (used for job matching + notifications)
    await pool.query(
      'UPDATE candidates SET resume_path = ?, resume_text = ?, skills = ? WHERE id = ?',
      [filePath, resumeText, skillsCsv, req.user.candidate_id]
    )

    // Sync resume text to any existing pending applications
    await pool.query(
      "UPDATE applications SET resume_path = ?, resume_text = ? WHERE candidate_id = ? AND status = 'pending'",
      [filePath, resumeText, req.user.candidate_id]
    )

    // ── Notify candidate of open jobs that match their new CV ──────────────
    if (resumeText && resumeText.length > 20) {
      try {
        const { notifyMatchingCandidates } = require('../utils/jobMatchNotify')
        const [openJobs] = await pool.query(
          `SELECT j.id, j.title, j.required_skills, j.required_education,
                  j.required_experience, j.required_field_of_study, j.location, j.deadline
           FROM jobs j
           WHERE j.status = 'open' AND j.deadline > NOW()`
        )
        const notified = []
        for (const job of openJobs) {
          const n = await notifyMatchingCandidates(job, {
            logPrefix: '[CV Upload]',
            onlyCandidateId: req.user.candidate_id,
            freshCandidate: {
              resume_text: resumeText,
              skills: skillsCsv,
            },
          })
          if (n > 0) notified.push(job.title)
        }
        if (notified.length) {
          console.log(`[CV Upload] Job match notifications: ${notified.join(', ')}`)
        }
      } catch (matchErr) {
        console.warn('[CV Upload] Job match notification error:', matchErr.message)
      }
    }

    res.json({
      message: 'Resume uploaded successfully.',
      resume_path: filePath,
      text_extracted: resumeText.length > 0,
      auto_applied: [],
      extracted: resumeText.length > 0 ? {
        full_name:  extractName(resumeText),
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
  // ── STEP 1: Try to extract directly from the Skills section of the CV ──
  // This is the most accurate approach — reads exactly what the candidate listed
  const SKILL_SECTION_HEADERS = [
    'technical skills', 'skills', 'core skills', 'key skills', 'competencies',
    'technologies', 'tools', 'tools & technologies', 'programming languages',
    'languages & frameworks', 'frameworks', 'expertise', 'proficiencies',
    'technical expertise', 'technical competencies', 'it skills', 'hard skills',
    'skills & technologies', 'skills and technologies', 'skills & tools',
    'certifications & skills', 'skills summary', 'skill set',
  ]

  // Next-section headers — stop reading when we hit one of these
  const STOP_HEADERS = [
    'experience', 'work experience', 'employment', 'education', 'projects',
    'certifications', 'awards', 'references', 'languages', 'interests',
    'hobbies', 'objective', 'summary', 'profile', 'about', 'contact',
    'personal', 'achievements', 'publications', 'volunteer', 'activities',
  ]

  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)

  // Find the skills section
  let skillsStart = -1
  for (let i = 0; i < lines.length; i++) {
    const lower = lines[i].toLowerCase().replace(/[^a-z\s&]/g, '').trim()
    if (SKILL_SECTION_HEADERS.some(h => lower === h || lower.startsWith(h + ':') || lower.startsWith(h + ' '))) {
      skillsStart = i
      break
    }
  }

  if (skillsStart !== -1) {
    // Collect lines until we hit the next section header
    const skillLines = []
    for (let i = skillsStart + 1; i < Math.min(skillsStart + 40, lines.length); i++) {
      const lower = lines[i].toLowerCase().replace(/[^a-z\s&]/g, '').trim()
      // Stop if we hit another section header
      if (STOP_HEADERS.some(h => lower === h || lower.startsWith(h + ':') || lower.startsWith(h + ' '))) break
      // Stop if line looks like a section header (short, all caps or title case, no commas)
      if (lines[i].length < 30 && /^[A-Z][A-Z\s&]+$/.test(lines[i])) break
      skillLines.push(lines[i])
    }

    if (skillLines.length > 0) {
      const rawSkillText = skillLines.join(', ')
      // Split by common delimiters: comma, pipe, bullet, semicolon, newline
      const parsed = rawSkillText
        .split(/[,|•·;\/\n\t]+/)
        .map(s => s.replace(/^[-–—*►▪▸◦\s]+/, '').replace(/[-–—*►▪▸◦\s]+$/, '').trim())
        .filter(s => s.length >= 2 && s.length <= 60)
        .filter(s => !/^\d+$/.test(s))  // skip pure numbers
        .filter(s => !/^(and|or|the|with|for|in|of|to|a|an)$/i.test(s))  // skip common words
        .map(s => s.toLowerCase())

      // Deduplicate
      const unique = [...new Set(parsed)].sort()
      if (unique.length >= 2) return unique
    }
  }

  // ── STEP 2: Fallback — scan full text against curated keyword list ──────
  // Used when no Skills section is found or it's too short
  const KNOWN_SKILLS = [
    'javascript','typescript','python','java','c++','c#','php','ruby','golang','rust',
    'swift','kotlin','scala','matlab','perl','shell','bash','powershell','groovy',
    'dart','elixir','haskell','lua','objective-c','assembly','cobol','fortran','vba',
    'solidity','react','react.js','reactjs','vue','angular','next.js','nuxt','svelte',
    'gatsby','jquery','react native','flutter','ionic','xamarin','electron','expo',
    'node.js','nodejs','express','django','flask','fastapi','spring','spring boot',
    'laravel','rails','asp.net','.net','nestjs','koa','fastify','phoenix','strapi',
    'html','css','sass','scss','tailwind','bootstrap','graphql','rest api','rest apis',
    'soap','grpc','websocket','oauth','jwt','swagger',
    'mysql','postgresql','mongodb','redis','sqlite','oracle','firebase','supabase',
    'cassandra','dynamodb','elasticsearch','mariadb','sql server','bigquery','snowflake',
    'prisma','sequelize','typeorm','mongoose','sqlalchemy','sql',
    'aws','azure','gcp','google cloud','docker','kubernetes','terraform','ansible',
    'jenkins','github actions','gitlab ci','nginx','linux','ubuntu','devops','ci/cd',
    'prometheus','grafana','datadog','kibana','vercel','netlify','cloudflare',
    'git','github','gitlab','bitbucket','jira','confluence','trello',
    'machine learning','deep learning','tensorflow','pytorch','scikit-learn','keras',
    'pandas','numpy','scipy','matplotlib','seaborn','opencv','nltk','spacy',
    'computer vision','natural language processing','nlp','neural network',
    'random forest','gradient boosting','xgboost','data analysis','data science',
    'data visualization','tableau','power bi','apache spark','kafka','hadoop','airflow',
    'networking','network security','network administration','routing','switching',
    'subnetting','tcp/ip','dns','dhcp','vpn','firewall','vlan','ospf','bgp',
    'wireless networking','wifi','cisco','huawei','wireshark','nmap','packet tracer',
    'ccna','ccnp','ccie','network+','comptia network+',
    'cybersecurity','cyber security','information security','penetration testing',
    'ethical hacking','ssl','tls','encryption','owasp','kali linux','siem',
    'cissp','ceh','oscp','security+','it security','malware analysis','forensics',
    'it support','technical support','help desk','system administration',
    'windows server','active directory','vmware','hyper-v','virtualbox',
    'it essentials','it infrastructure','it officer','it management',
    'software testing','manual testing','automated testing','test automation',
    'unit testing','selenium','cypress','jest','postman','qa','quality assurance',
    'istqb','rwstqb','regression testing','performance testing',
    'android','ios','mobile development','mobile app','android studio','xcode',
    'blockchain','web3','ethereum','smart contracts','hyperledger',
    'microservices','agile','scrum','kanban','mvc','mvvm','system design',
    'figma','photoshop','illustrator','canva','ui/ux','wireframing','prototyping',
    'project management','pmp','prince2','scrum master','itil',
    'excel','word','powerpoint','microsoft office','google workspace','sharepoint',
    'hcia','hcip','hcie','huawei certified','mcsa','mcse','rhce','lpic',
    'software testing certificate','network essentials',
  ]

  const lower = text.toLowerCase()
  return [...new Set(KNOWN_SKILLS.filter(s => lower.includes(s)))].sort()
}

function extractExperience(text) {
  if (!text) return 0

  // ── Pattern 1: Explicit statements like "3 years of experience" ──────────
  const explicitPatterns = [
    /(\d+)\s*\+?\s*years?\s+(?:of\s+)?(?:work\s+|professional\s+|relevant\s+)?experience/i,
    /(?:over|more\s+than|approximately|about)\s+(\d+)\s*\+?\s*years?/i,
    /experience[:\s]+(\d+)\s*\+?\s*years?/i,
    /(\d+)\s*\+?\s*yrs?\s+(?:of\s+)?(?:work\s+)?experience/i,
    /for\s+(?:the\s+past\s+)?(\d+)\s*\+?\s*years?/i,
    /(\d+)\s*year[s]?\s+(?:of\s+)?(?:work|professional|industry|working)\s+experience/i,
    /(\d+)\s*year[s]?\s+(?:as\s+a?|at|in\s+the)/i,
    /experienced\s+(?:for|with)\s+(\d+)\s*year[s]?/i,
  ]

  for (const p of explicitPatterns) {
    const m = text.match(p)
    if (m) {
      const val = parseInt(m[1])
      if (val > 0 && val < 50) return val
    }
  }

  // ── Pattern 2: Calculate from date ranges in work history ─────────────────
  // Handles: "Jan 2019 – Dec 2023", "2020 - Present", "March 2018 to June 2022"
  const currentYear = new Date().getFullYear()
  const currentMonth = new Date().getMonth() + 1

  // Full date ranges with months: "Jan 2019 – Present", "March 2018 - June 2022"
  const MONTHS = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december'
  const fullDateRangeRegex = new RegExp(
    `(?:${MONTHS})[.,]?\\s*(\\d{4})\\s*[-–—to]+\\s*((?:${MONTHS})[.,]?\\s*\\d{4}|present|now|current|till\\s+date|to\\s+date)`,
    'gi'
  )

  const yearOnlyRangeRegex = /(\d{4})\s*[-–—]\s*(\d{4}|present|now|current|till\s+date|to\s+date)/gi

  // Collect all date ranges, merge overlapping ones
  const ranges = []

  // Process full date ranges
  let match
  while ((match = fullDateRangeRegex.exec(text)) !== null) {
    const startYear = parseInt(match[1])
    const endStr = match[2].trim()
    let endYear = currentYear
    if (!/present|now|current|till|to\s+date/i.test(endStr)) {
      const yearMatch = endStr.match(/\d{4}/)
      if (yearMatch) endYear = parseInt(yearMatch[0])
    }
    if (startYear >= 1980 && startYear <= currentYear && endYear >= startYear && endYear <= currentYear + 1) {
      ranges.push({ start: startYear, end: endYear })
    }
  }

  // Process year-only ranges (if no full date ranges found)
  if (ranges.length === 0) {
    while ((match = yearOnlyRangeRegex.exec(text)) !== null) {
      const startYear = parseInt(match[1])
      const endStr = match[2].trim()
      let endYear = currentYear
      if (!/present|now|current|till|to\s+date/i.test(endStr)) {
        endYear = parseInt(endStr)
      }
      if (startYear >= 1980 && startYear <= currentYear && endYear >= startYear && endYear <= currentYear + 1) {
        ranges.push({ start: startYear, end: endYear })
      }
    }
  }

  if (ranges.length > 0) {
    // Sort ranges and merge overlapping periods
    ranges.sort((a, b) => a.start - b.start)
    const merged = [ranges[0]]
    for (let i = 1; i < ranges.length; i++) {
      const last = merged[merged.length - 1]
      if (ranges[i].start <= last.end) {
        last.end = Math.max(last.end, ranges[i].end)
      } else {
        merged.push(ranges[i])
      }
    }
    // Sum total years
    let totalYears = 0
    for (const r of merged) {
      totalYears += (r.end - r.start)
    }
    if (totalYears > 0 && totalYears < 50) return totalYears
  }

  // ── Pattern 3: Single year mentioned in work section ─────────────────────
  // "Since 2020", "From 2021"
  const sinceMatch = text.match(/(?:since|from)\s+(20\d{2}|19\d{2})/i)
  if (sinceMatch) {
    const startYear = parseInt(sinceMatch[1])
    const years = currentYear - startYear
    if (years > 0 && years < 40) return years
  }

  return 0
}

function extractEducation(text) {
  const lower = text.toLowerCase()

  // PhD — must appear as a degree, not in a name/title
  if (/\bph\.?d\b/.test(lower) || /\bdoctor(?:ate|al)?\s+(?:of|in|degree)\b/.test(lower)) return 'phd'

  // Master's — must be a degree context, NOT "headmaster" or "master of ceremonies"
  // Require "master" to be followed by degree-related words OR preceded by degree words
  if (
    /\bmaster'?s?\s+(?:degree|of science|of arts|of business|in\s+\w)/i.test(text) ||
    /\bm\.sc\b|\bmsc\b|\bm\.s\.\b|\bmba\b|\bm\.eng\b|\bm\.tech\b/i.test(text) ||
    /\bmaster\s+(?:of\s+)?(?:science|arts|engineering|technology|business|information|computer)/i.test(text)
  ) return 'master'

  // Bachelor's
  if (
    /\bbachelor'?s?\s+(?:degree|of science|of arts|in\s+\w)/i.test(text) ||
    /\bb\.sc\b|\bbsc\b|\bb\.s\.\b|\bb\.a\.\b|\bb\.eng\b|\bb\.tech\b/i.test(text) ||
    /\bundergraduate\b/i.test(text) ||
    /\ba0\b/.test(lower)   // Rwanda: A0 = bachelor equivalent
  ) return 'bachelor'

  // Diploma / Associate — Rwanda: A1, A2 = diploma/advanced diploma
  if (
    /\bdiploma\b/i.test(text) || /\bassociate\b/i.test(text) || /\bhnd\b/i.test(text) ||
    /\ba1\b/.test(lower) ||
    /\btvet\b/i.test(text) || /\badvanced\s+diploma\b/i.test(text)
  ) return 'diploma'

  // A2 — Rwanda Advanced Secondary Certificate
  if (/\ba2\b/.test(lower) || /\badvanced\s+secondary\b/i.test(text)) return 'a2'

  // High school
  if (
    /\bhigh\s+school\b/i.test(text) || /\bsecondary\s+school\b/i.test(text) ||
    /\ba[\-\s]?level\b/i.test(text) || /\bo[\-\s]?level\b/i.test(text) ||
    /\bsenior\s+(?:secondary|high)\b/i.test(text)
  ) return 'high_school'

  return null
}

function extractName(text) {
  // Common CV section headers to skip
  const SKIP_WORDS = new Set([
    'professional', 'summary', 'experience', 'education', 'skills', 'objective',
    'profile', 'contact', 'references', 'certifications', 'projects', 'awards',
    'languages', 'interests', 'hobbies', 'curriculum', 'vitae', 'resume',
    'personal', 'details', 'information', 'employment', 'history', 'work',
  ])

  // 1. Look for explicit "Name: ..." pattern first
  const namePattern = text.match(/(?:^|\n)\s*(?:name|full\s*name)\s*[:\-]\s*([A-Z][a-zA-Z\s]{2,40})/im)
  if (namePattern) {
    const candidate = namePattern[1].trim()
    const words = candidate.toLowerCase().split(/\s+/)
    if (!words.some(w => SKIP_WORDS.has(w))) return candidate
  }

  // 2. Scan first 8 lines for a name-like line
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
  for (const line of lines.slice(0, 8)) {
    if (line.length > 50) continue
    if (line.includes('@') || line.includes('http') || /^\d/.test(line)) continue
    if (/[|•·,;:\/\\]/.test(line)) continue  // skip lines with separators
    // Must look like "Firstname Lastname" (2-4 words, each capitalized)
    if (/^[A-Z][a-zA-Z'-]{1,20}(\s[A-Z][a-zA-Z'-]{1,20}){1,3}$/.test(line)) {
      const words = line.toLowerCase().split(/\s+/)
      if (!words.some(w => SKIP_WORDS.has(w))) return line
    }
  }
  return null
}

function extractEmail(text) {
  const m = text.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/)
  return m ? m[0] : null
}

function extractPhone(text) {
  // Match real phone numbers only:
  // - International: +250788001001, +1-800-555-0100
  // - Local: 0788001001, 078 800 1001
  // Must be 9-15 digits total, NOT a long ID number (>15 digits)
  const patterns = [
    // Explicit label: "Phone: +250788001001" or "Tel: 078 800 1001"
    /(?:phone|tel|telephone|mobile|cell|contact)[:\s#]*(\+?[\d][\d\s\-().]{7,17}[\d])/i,
    // International format: starts with + followed by country code
    /(\+\d{1,3}[\s\-]?\d{2,4}[\s\-]?\d{3,4}[\s\-]?\d{3,6})/,
    // Rwanda format: 07X or 25078X
    /((?:0|250)\s?7[2-9]\s?\d{3}\s?\d{3})/,
  ]

  for (const p of patterns) {
    const m = text.match(p)
    if (m) {
      // Take only the first line of the match, strip whitespace
      const raw    = (m[1] || m[0]).split('\n')[0].trim()
      const digits = raw.replace(/\D/g, '')
      // Valid phone: 9-15 digits
      if (digits.length >= 9 && digits.length <= 15) return raw
    }
  }
  return null
}

function extractName(text) {
  const SKIP_WORDS = new Set([
    'professional', 'summary', 'experience', 'education', 'skills', 'objective',
    'profile', 'contact', 'references', 'certifications', 'projects', 'awards',
    'languages', 'interests', 'hobbies', 'curriculum', 'vitae', 'resume',
    'personal', 'details', 'information', 'employment', 'history', 'work',
    'province', 'district', 'sector', 'cell', 'village', 'address', 'nationality',
  ])

  // 1. Explicit "Name: ..." pattern — take only the first line of the match
  const namePattern = text.match(/(?:^|\n)\s*(?:full\s*name|name)\s*[:\-]\s*([^\n]{2,50})/im)
  if (namePattern) {
    // Take only first line, trim trailing location/extra info
    const raw = namePattern[1].split('\n')[0].trim()
    // Remove anything after a newline, comma, or common separators
    const clean = raw.split(/[,|•·]/)[0].trim()
    if (clean.length >= 2 && clean.length <= 50) {
      const words = clean.toLowerCase().split(/\s+/)
      if (!words.some(w => SKIP_WORDS.has(w))) return clean
    }
  }

  // 2. Scan first 6 lines for a name-like line (2-4 capitalized words)
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
  for (const line of lines.slice(0, 6)) {
    if (line.length > 50) continue
    if (line.includes('@') || line.includes('http') || /^\d/.test(line)) continue
    if (/[|•·,;:\/\\@\d]/.test(line)) continue
    if (/^[A-Z][a-zA-Z'-]{1,25}(\s[A-Z][a-zA-Z'-]{1,25}){1,3}$/.test(line)) {
      const words = line.toLowerCase().split(/\s+/)
      if (!words.some(w => SKIP_WORDS.has(w))) return line
    }
  }
  return null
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

// GET /api/resume/analysis — return the saved ML analysis for this candidate
router.get('/analysis', auth(['candidate']), (req, res) => {
  const analysisPath = path.join(ANALYSIS_DIR, `candidate_${req.user.candidate_id}.json`)
  if (!fs.existsSync(analysisPath)) {
    return res.status(404).json({ message: 'No CV analysis found. Upload a CV first.' })
  }
  try {
    const data = JSON.parse(fs.readFileSync(analysisPath, 'utf8'))
    res.json(data)
  } catch {
    res.status(500).json({ message: 'Failed to read analysis file.' })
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
