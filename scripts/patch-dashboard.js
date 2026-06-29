const fs = require('fs')
const p = 'client/src/pages/candidate/Dashboard.jsx'
let lines = fs.readFileSync(p, 'utf8').split(/\r?\n/)
const start = lines.findIndex((l) => l.includes('function ScreeningModal'))
const end = lines.findIndex((l, i) => i > start && l.startsWith('export default'))
if (start === -1 || end === -1) {
  console.error('markers not found', start, end)
  process.exit(1)
}
const imp = [
  "import ScreeningModal from './ScreeningModal'",
  "import { IconSearch, IconMapPin, IconGraduation, IconBriefcase, IconCalendar, IconClose } from '../../components/Icons'",
]
lines.splice(start, end - start, ...imp)
let s = lines.join('\n')
s = s.replace(
  /<div style=\{\{ padding: '24px 28px', display: 'flex', gap: 22, alignItems: 'flex-start' \}\}>/,
  '<div className="cp-dashboard">'
)
s = s.replace(
  /background: 'linear-gradient\(135deg, #6366f1 0%, #8b5cf6 55%, #c084fc 100%\)',\s*\n\s*borderRadius: 14, padding: '16px 20px', color: '#fff',\s*\n\s*position: 'relative', overflow: 'hidden',\s*\n\s*\}\}>/,
  "className=\"cp-hero\">"
)
s = s.replace(
  /<p style=\{\{ fontSize: 12, color: 'rgba\(255,255,255,0\.75\)', marginBottom: 3, fontWeight: 500 \}\}>\{greeting\}[^<]*<\/p>/,
  '<p className="cp-hero-greeting">{greeting}</p>'
)
s = s.replace(
  /<h1 style=\{\{ fontSize: 18, fontWeight: 900, marginBottom: 3, letterSpacing: -0\.2 \}\}>\{displayName\}<\/h1>/,
  '<h1>{displayName}</h1>'
)
s = s.replace(
  /<p style=\{\{ fontSize: 11, color: 'rgba\(255,255,255,0\.6\)', fontWeight: 500 \}\}>[^<]+<\/p>/,
  '<p className="cp-hero-sub">Resume Screening System · Candidate Portal</p>'
)
s = s.replace(/icon: '🎓'|icon: '💡'|icon: '📄'|icon: '💼'/g, "icon: ''")
s = s.replace(
  /deadline={resultModal\.jobTitle}/,
  'deadline={resultModal.deadline}'
)
if (!s.includes('deadline={resultModal.deadline}')) {
  s = s.replace(
    /jobTitle=\{resultModal\.jobTitle\}\s*\n\s*onClose/,
    'jobTitle={resultModal.jobTitle}\n          deadline={resultModal.deadline}\n          onClose'
  )
}
fs.writeFileSync(p, s)
console.log('patched dashboard')
