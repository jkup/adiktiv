const fs = require('node:fs')
const path = require('node:path')

// Follow the catalog so new games are included when they get a card.
const catalog = fs.readFileSync('index.html', 'utf8')
const games = new Set(
  [...catalog.matchAll(/href="([a-z0-9-]+)\//g)].map((match) => match[1]),
)
const files = [
  'index.html',
  'classic.html',
  'arcade.css',
  'arcade.js',
  'recent.js',
  'mark.svg',
]
for (const name of fs.readdirSync('social')) {
  if (name.endsWith('.png')) files.push(path.join('social', name))
}
for (const game of games) {
  for (const name of fs.readdirSync(game)) {
    if (/\.(html|js|css|svg)$/.test(name) && !name.endsWith('.test.js'))
      files.push(path.join(game, name))
  }
}

fs.rmSync('dist', { recursive: true, force: true })
for (const file of files) {
  const target = path.join('dist', file)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.copyFileSync(file, target)
}
console.log('Packaged ' + files.length + ' arcade files')
