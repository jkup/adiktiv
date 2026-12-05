import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import worker from './worker.mjs'

const routes = JSON.parse(readFileSync('wrangler.jsonc')).assets
  .run_worker_first
const env = {
  ASSETS: {
    fetch(input, options) {
      const request = new Request(input, options)
      const { pathname } = new URL(request.url)
      const html = readFileSync(
        '.' + pathname + (pathname.endsWith('/') ? 'index.html' : '.html'),
        'utf8',
      )
      if (request.headers.has('if-none-match'))
        return new Response(null, { status: 304 })
      return new Response(request.method === 'HEAD' ? null : html, {
        headers: { 'content-type': 'text/html', etag: '"static"' },
      })
    },
  },
}
const get = (path, options) =>
  worker.fetch(new Request('https://untrusted.example' + path, options), env)

for (const [path, expected] of [
  ['/echo/?daily=2026-12-05&beat=250&src=x', 'daily=2026-12-05&beat=250'],
  ['/echo/?seed=0&beat=0', 'seed=0&beat=0'],
  ['/gulp/classic?beat=500', 'beat=500'],
  ['/orbit/?beat=234&beat=666', 'beat=234'],
  ['/bounce/?beat=99&seed=4294967295', 'beat=99&seed=4294967295'],
  ['/vault/?run=g12xyz&beat=5000', 'run=g12xyz&beat=5000'],
  ['/vault/?run=today', 'run=today'],
  ['/gulp/?dive=42&lessons=1&beat=92', 'dive=42&lessons=1&beat=92'],
  ['/gulp/?daily=2026-11-02&beat=%22%3E', 'daily=2026-11-02'],
  ['/fuse/?board=23&v=1&beat=3', 'board=23&v=1'],
]) {
  const route = path.split('?')[0]
  assert(routes.includes(route))
  const result = await get(path, { headers: { 'if-none-match': '"static"' } })
  assert.equal(result.status, 200)
  assert.equal(result.headers.get('etag'), null)
  assert.match(result.headers.get('cache-control'), /no-store/)
  const html = await result.text()
  const url =
    'https://adiktiv.jonkuperman.com' +
    route +
    '?' +
    expected.replaceAll('&', '&amp;')
  assert(html.includes('rel="canonical" href="' + url + '"'))
  assert(html.includes('property="og:url" content="' + url + '"'))
  assert(!html.includes('untrusted.example'))
}

for (const path of [
  '/',
  '/echo/',
  '/echo/?daily=2026-02-30',
  '/vault/?run=%22%3E',
  '/fuse/?board=-1',
  '/orbit/?utm_source=test',
]) {
  assert.equal((await get(path)).headers.get('etag'), '"static"')
}
const head = await get('/orbit/?beat=80', { method: 'HEAD' })
assert.equal(head.headers.get('etag'), null)
assert.equal(head.body, null)
console.log('Challenge metadata checks passed')
