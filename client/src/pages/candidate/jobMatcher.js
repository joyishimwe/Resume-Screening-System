// All available jobs (replaced by API call later)
export const allJobs = [
  {
    id: 1, title: 'Software Engineer', location: 'Kigali', job_type: 'full_time',
    deadline: '2026-06-01', status: 'open',
    required_skills: ['javascript', 'react', 'node.js', 'mysql'],
    required_experience: 2, required_education: 'bachelor',
  },
  {
    id: 2, title: 'Data Scientist', location: 'Kigali', job_type: 'full_time',
    deadline: '2026-06-15', status: 'open',
    required_skills: ['python', 'machine learning', 'tensorflow', 'sql'],
    required_experience: 1, required_education: 'bachelor',
  },
  {
    id: 3, title: 'Web Developer', location: 'Musanze', job_type: 'full_time',
    deadline: '2026-07-01', status: 'open',
    required_skills: ['html', 'css', 'javascript', 'php'],
    required_experience: 1, required_education: 'diploma',
  },
]

const EDU_RANK = { high_school: 1, diploma: 2, bachelor: 3, master: 4, phd: 5 }

/**
 * Returns jobs that match the candidate's profile, sorted by match score.
 * A job is shown only if the candidate meets the education level
 * and has at least one matching skill.
 */
export function getMatchingJobs(candidate) {
  if (!candidate || !candidate.skills) return []

  const candidateSkills = Array.isArray(candidate.skills)
    ? candidate.skills.map(s => s.toLowerCase())
    : candidate.skills.split(',').map(s => s.trim().toLowerCase())

  const candidateEduRank = EDU_RANK[candidate.education] || 0
  const candidateExp = parseInt(candidate.experience) || 0

  return allJobs
    .filter(job => job.status === 'open')
    .map(job => {
      const requiredEduRank = EDU_RANK[job.required_education] || 0
      const meetsEdu = candidateEduRank >= requiredEduRank
      const meetsExp = candidateExp >= job.required_experience

      const matchedSkills = job.required_skills.filter(s => candidateSkills.includes(s))
      const skillScore = Math.round((matchedSkills.length / job.required_skills.length) * 100)

      return { ...job, matchScore: skillScore, matchedSkills, meetsEdu, meetsExp }
    })
    .filter(job => job.matchedSkills.length > 0 && job.meetsEdu)
    .sort((a, b) => b.matchScore - a.matchScore)
}
