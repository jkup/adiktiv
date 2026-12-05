const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')

const origin = 'https://adiktiv.jonkuperman.com'

function checkCard(file, meta) {
  const page = file === 'classic.html' ? 'gulp/classic.html' : file
  const route = '/' + page.replace(/index\.html$/, '').replace(/\.html$/, '')
  const name =
    page === 'index.html'
      ? 'arcade'
      : page === 'gulp/index.html'
        ? 'frenzy'
        : page === 'gulp/classic.html'
          ? 'classic'
          : path.dirname(page)
  const image = 'social/' + name + '.png'
  const expected = {
    canonical: origin + route,
    'og:url': origin + route,
    'og:type': 'website',
    'og:image': origin + '/' + image,
    'og:image:type': 'image/png',
    'og:image:width': '1200',
    'og:image:height': '630',
    'twitter:card': 'summary_large_image',
    'twitter:image': origin + '/' + image,
  }
  for (const [key, value] of Object.entries(expected))
    assert.equal(meta.get(key), value, file + ' needs ' + key + ' = ' + value)
  for (const prefix of ['og', 'twitter']) {
    for (const field of ['title', 'description', 'image:alt']) {
      const key = prefix + ':' + field
      assert(meta.get(key)?.trim(), file + ' needs ' + key)
    }
  }

  // Check the actual PNG header, independently of the advertised dimensions.
  const png = fs.readFileSync(image)
  assert(png.length < 1_000_000, image + ' must be under 1 MB')
  assert.equal(
    png.subarray(0, 16).toString('hex'),
    '89504e470d0a1a0a0000000d49484452',
    image + ' needs a PNG header',
  )
  assert.equal(png.readUInt32BE(16), 1200, image + ' width')
  assert.equal(png.readUInt32BE(20), 630, image + ' height')
}

function links(file) {
  const text = fs.readFileSync(file, 'utf8')
  const destinations = []
  const meta = new Map()
  for (const [, tag, raw] of text.matchAll(/<([a-z][\w-]*)\b([^>]*)>/gi)) {
    const attrs = Object.fromEntries(
      [...raw.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]),
    )
    const canonical = tag === 'link' && attrs.rel === 'canonical'
    if (tag === 'meta' || canonical) {
      const key = canonical ? 'canonical' : attrs.property || attrs.name
      if (key) {
        assert(!meta.has(key), file + ' duplicates ' + key)
        meta.set(key, canonical ? attrs.href : attrs.content)
      }
      continue
    }
    for (const attr of ['href', 'src']) {
      const ref = attrs[attr]?.split('?')[0]
      if (!ref || ref.startsWith('#')) continue
      assert(
        !ref.startsWith('/') && !ref.includes(':'),
        'Expected a relative URL in ' + file,
      )
      let target = path.join(path.dirname(file), ref)
      if (ref.endsWith('/')) target = path.join(target, 'index.html')
      assert(fs.existsSync(target), file + ' references missing ' + target)
      if (attr === 'href' && target.endsWith('.html')) destinations.push(target)
    }
  }
  checkCard(file, meta)
  return destinations
}

const games = new Set(links('index.html'))
assert.equal(games.size, 7)
assert(links('classic.html').includes('gulp/classic.html'))
for (const game of games)
  assert(links(game).includes('index.html'), game + ' needs an arcade link')
console.log('Arcade and game share cards passed')
for (const dir of new Set([...games].map((file) => path.dirname(file)))) {
  for (const file of fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.test.js')))
    execFileSync(process.execPath, [path.join(dir, file)], { stdio: 'inherit' })
}
execFileSync(process.execPath, ['recent.test.js'], { stdio: 'inherit' })
execFileSync(process.execPath, ['worker.test.mjs'], { stdio: 'inherit' })
console.log('Arcade checks passed')
