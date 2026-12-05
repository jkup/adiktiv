const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
function links(file) {
  const text = fs.readFileSync(file, 'utf8')
  const destinations = []
  for (const [, attr, ref] of text.matchAll(/\b(href|src)="([^"]+)"/g)) {
    if (ref.startsWith('#')) continue
    assert(
      !ref.startsWith('/') && !ref.includes(':'),
      'Expected a relative URL in ' + file,
    )
    let target = path.join(path.dirname(file), ref)
    if (ref.endsWith('/')) target = path.join(target, 'index.html')
    assert(fs.existsSync(target), file + ' references missing ' + target)
    if (attr === 'href' && target.endsWith('.html')) destinations.push(target)
  }
  return destinations
}
const games = new Set(links('index.html'))
assert.equal(games.size, 7)
for (const game of games)
  assert(links(game).includes('index.html'), game + ' needs an arcade link')
for (const dir of new Set([...games].map((file) => path.dirname(file)))) {
  for (const file of fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.test.js')))
    execFileSync(process.execPath, [path.join(dir, file)], { stdio: 'inherit' })
}
console.log('Arcade checks passed')
