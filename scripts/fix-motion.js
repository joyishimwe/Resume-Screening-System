const fs = require('fs')
const path = process.argv[2]
let s = fs.readFileSync(path, 'utf8')
s = s.replace(/<\/?motion\b/g, (m) => m.replace('motion', 'div'))
fs.writeFileSync(path, s)
console.log('fixed', path, fs.readFileSync(path, 'utf8').includes('motion') ? 'WARN still motion' : 'ok')
