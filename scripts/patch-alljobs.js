const fs = require('fs')
const p = 'client/src/pages/candidate/AllJobs.jsx'
let lines = fs.readFileSync(p, 'utf8').split(/\r?\n/)
const start = lines.findIndex((l) => l.includes('function ScreeningModal'))
const end = lines.findIndex((l, i) => i > start && l.startsWith('export default'))
lines.splice(start, end - start, "import ScreeningModal from './ScreeningModal'")
let s = lines.join('\n')
if (!s.includes("import ScreeningModal")) {
  s = s.replace(
    "import { getAllJobsForCandidate",
    "import ScreeningModal from './ScreeningModal'\nimport { getAllJobsForCandidate"
  )
}
fs.writeFileSync(p, s)
console.log('patched AllJobs')
