/**
 * Shared job requirement vs candidate profile matching.
 * Used for job listings, notifications, and screening.
 */

const fs = require('fs')
const path = require('path')

const ANALYSIS_DIR = path.join(__dirname, '..', 'uploads', 'cv_analysis')

const EDU_RANK = {
  high_school: 1,
  a2: 2,
  diploma: 3,
  bachelor: 4,
  master: 5,
  phd: 6,
}

const SYNONYMS = {
  'api development': ['rest api', 'rest apis', 'api', 'restful', 'web api', 'backend api'],
  'node js': ['node.js', 'nodejs', 'node'],
  'node.js': ['nodejs', 'node js', 'node'],
  'rest apis': ['rest api', 'restful api', 'api development', 'rest'],
  react: ['reactjs', 'react.js'],
  vue: ['vuejs', 'vue.js'],
  postgresql: ['postgres'],
  mysql: ['sql', 'mysql'],
  javascript: ['js', 'ecmascript'],
  typescript: ['ts'],
  'machine learning': ['ml', 'deep learning'],
  'power bi': ['powerbi', 'power-bi'],
  'scikit-learn': ['sklearn', 'scikit learn'],
}

function normaliseText(text) {
  if (!text) return ''
  return String(text).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()
}

function normaliseEdu(text) {
  if (!text) return null
  const t = String(text).toLowerCase()
  if (t.includes('phd') || t.includes('ph.d') || t.includes('doctor')) return 'phd'
  if (t.includes('master') || t.includes('m.sc') || t.includes('msc') || t.includes('mba')) return 'master'
  if (t.includes('bachelor') || t.includes('bsc') || t.includes('undergraduate') || t.includes('degree')) return 'bachelor'
  if (t.includes('diploma') || t.includes('associate') || t.includes('hnd') || t.includes('a1')) return 'diploma'
  if (t === 'a2' || t.includes('a2')) return 'a2'
  if (t.includes('high school') || t.includes('secondary')) return 'high_school'
  if (EDU_RANK[t.trim()]) return t.trim()
  return null
}

function loadAnalysisSkills(candidateId) {
  try {
    const filePath = path.join(ANALYSIS_DIR, `candidate_${candidateId}.json`)
    if (!fs.existsSync(filePath)) return []
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    const raw = data.extracted_skills || data.skills_extracted || []
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

function buildSkillSet(candidate, resumeText = '') {
  const set = new Set()
  const add = (s) => {
    const v = (s || '').trim().toLowerCase()
    if (v && v.length >= 2) set.add(v)
  }
  // 1. Skills column (comma-separated from profile)
  if (candidate.skills) candidate.skills.split(',').forEach(add)
  // 2. Skills extracted from CV analysis JSON
  if (candidate.id) loadAnalysisSkills(candidate.id).forEach(add)
  // 3. Skills from stored resume_text in candidates table
  if (candidate.resume_text && candidate.resume_text.length > 10) {
    const analysisSkills = extractSkillsFromText(candidate.resume_text)
    analysisSkills.forEach(add)
  }
  // 4. Skills from the override resume text passed in
  if (resumeText && resumeText.length > 10 && resumeText !== candidate.resume_text) {
    const analysisSkills = extractSkillsFromText(resumeText)
    analysisSkills.forEach(add)
  }
  return set
}

// Extract skills from raw CV text using the known skills list
const KNOWN_SKILLS_FOR_MATCHING = [
  'javascript','typescript','python','java','c++','c#','php','ruby','golang','rust',
  'swift','kotlin','scala','matlab','perl','shell','bash','powershell','dart',
  'react','react.js','reactjs','vue','angular','next.js','nuxt','svelte','jquery',
  'react native','flutter','ionic','xamarin','electron','node.js','nodejs','express',
  'django','flask','fastapi','spring','spring boot','laravel','rails','asp.net','.net',
  'nestjs','html','css','sass','scss','tailwind','bootstrap','graphql','rest api',
  'rest apis','soap','grpc','websocket','oauth','jwt','swagger',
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
]

function extractSkillsFromText(text) {
  if (!text) return []
  const lower = text.toLowerCase()
  return KNOWN_SKILLS_FOR_MATCHING.filter(s => lower.includes(s))
}

function skillMatches(reqSkill, skillSet, resumeNorm) {
  const sn = (reqSkill || '').trim().toLowerCase()
  if (!sn) return false
  if (skillSet.has(sn)) return true
  if (!resumeNorm) return false
  const norm = sn.replace(/[^a-z0-9\s]/g, ' ').trim()
  if (norm && resumeNorm.includes(norm)) return true
  const synonyms = SYNONYMS[norm] || []
  if (synonyms.some((s) => resumeNorm.includes(s))) return true
  const words = norm.split(' ').filter((w) => w.length > 2)
  if (words.length > 1 && words.every((w) => resumeNorm.includes(w))) return true
  return false
}

/** Skill match 0–100 */
function skillMatchPercent(candidate, job, resumeText) {
  const required = (job.required_skills || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (!required.length) return 100

  const skillSet = buildSkillSet(candidate, resumeText)
  const resumeNorm = normaliseText(resumeText || candidate.resume_text || '')
  const matched = required.filter((s) => skillMatches(s, skillSet, resumeNorm)).length
  return Math.round((matched / required.length) * 100)
}

function educationMatchPercent(candidateEdu, requiredEdu) {
  const cRank = EDU_RANK[normaliseEdu(candidateEdu)] || 0
  const rRank = EDU_RANK[normaliseEdu(requiredEdu)] || 0
  if (!rRank) return 100
  if (cRank >= rRank) return 100
  return Math.round((cRank / rRank) * 100)
}

function experienceMatchPercent(candidateExp, requiredExp) {
  const cExp = parseInt(candidateExp, 10) || 0
  const rExp = parseInt(requiredExp, 10) || 0
  if (!rExp) return 100
  if (cExp >= rExp) return 100
  return Math.round((cExp / rExp) * 100)
}

function fieldOfStudyMatchPercent(candidateField, requiredField) {
  const required = (requiredField || '').trim()
  if (!required) return 100
  const candidate = (candidateField || '').trim()
  if (!candidate) return 0

  const c = normaliseText(candidate)
  const r = normaliseText(required)
  if (c === r || c.includes(r) || r.includes(c)) return 100

  const rWords = r.split(' ').filter((w) => w.length > 2)
  if (!rWords.length) return 0
  const matched = rWords.filter((w) => c.includes(w)).length
  return Math.round((matched / rWords.length) * 100)
}

/**
 * Full profile vs job requirements.
 * @returns {object} scores 0–100 and meetsRequirements flag
 */
function evaluateProfileAgainstJob(candidate, job, resumeTextOverride = null) {
  const resumeText = resumeTextOverride ?? candidate.resume_text ?? ''

  const skills = skillMatchPercent(candidate, job, resumeText)
  const education = educationMatchPercent(candidate.education, job.required_education)
  const experience = experienceMatchPercent(candidate.experience, job.required_experience)
  const fieldOfStudy = fieldOfStudyMatchPercent(
    candidate.field_of_study,
    job.required_field_of_study
  )

  const overall = Math.round(
    skills * 0.45 + education * 0.2 + experience * 0.2 + fieldOfStudy * 0.15
  )

  const meetsEducation = education >= 100
  const meetsExperience = experience >= 100
  const meetsField =
    !job.required_field_of_study?.trim() || fieldOfStudy >= 50
  const hasSkillOverlap = skills > 0

  // A candidate qualifies for notification if their overall composite score >= 30%
  // This is intentionally lower than the shortlisting threshold (45%) —
  // we want to notify anyone who has a reasonable skill overlap with the job.
  const meetsRequirements = overall >= 30

  const requiredSkills = (job.required_skills || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const skillSet = buildSkillSet(candidate, resumeText)
  const resumeNorm = normaliseText(resumeText)
  const matchedSkills = requiredSkills.filter((s) => skillMatches(s, skillSet, resumeNorm))

  return {
    matchScore: overall,
    skillScore: skills,
    educationScore: education,
    experienceScore: experience,
    fieldOfStudyScore: fieldOfStudy,
    matchedSkills,
    meetsRequirements,
    meetsEducation,
    meetsExperience,
    meetsFieldOfStudy: meetsField,
  }
}

module.exports = {
  EDU_RANK,
  normaliseEdu,
  skillMatchPercent,
  educationMatchPercent,
  experienceMatchPercent,
  fieldOfStudyMatchPercent,
  evaluateProfileAgainstJob,
}
