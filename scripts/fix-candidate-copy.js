const fs = require('fs')
const path = require('path')
const dir = path.join(__dirname, '../client/src/pages/candidate')

const replacements = [
  [/✅ SHORTLISTED/g, 'Shortlisted'],
  [/❌ NOT SHORTLISTED/g, 'Not shortlisted'],
  [/✅ Shortlisted:/g, 'Shortlisted:'],
  [/❌ Not Shortlisted:/g, 'Not shortlisted:'],
  [/✅ Applied/g, 'Applied'],
  [/✅ Already Applied/g, 'Already applied'],
  [/The AI model will/g, 'Screening will'],
  [/the AI model will/g, 'screening will'],
  [/AI model/g, 'system'],
  [/AI screening/g, 'application screening'],
  [/AI-Powered Resume Screening System/g, 'Resume Screening System'],
  [/AI-Powered Candidate Screening/g, 'Candidate screening'],
  [/🤖 /g, ''],
  [/🔄 Refresh/g, 'Refresh'],
  [/🎯 /g, ''],
  [/📋 /g, ''],
  [/📊 /g, ''],
  [/📧 /g, ''],
  [/⚠️ /g, ''],
  [/⚡ /g, ''],
  [/🔍/g, ''],
  [/📍 /g, ''],
  [/🎓 /g, ''],
  [/💼 /g, ''],
  [/💡 /g, ''],
  [/📅 /g, ''],
  [/👋/g, ''],
  [/🎉 /g, ''],
  [/✓ /g, ''],
  [/▲ Hide Details/g, 'Hide details'],
  [/▼ View Score Breakdown/g, 'View score breakdown'],
  [/ML Model \(10%\)/g, 'Model score (10%)'],
  [/Track your application status and AI screening results\./g, 'Track your application status and screening results.'],
  [/All caught up! ✅/g, 'All caught up.'],
  [/✓ Mark all as read/g, 'Mark all as read'],
]

for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.jsx')) continue
  const p = path.join(dir, f)
  let s = fs.readFileSync(p, 'utf8')
  let changed = false
  for (const [re, rep] of replacements) {
    if (re.test(s)) {
      s = s.replace(re, rep)
      changed = true
    }
  }
  if (changed) fs.writeFileSync(p, s)
  console.log(changed ? 'updated' : 'skip', f)
}
