// Exercise the actual input handlers with a deterministic clock and no browser.
const assert = require('node:assert/strict')
const vm = require('node:vm')
const Circuit = require('./circuit')
const noop = () => {}
const ctx = new Proxy({}, { get: () => noop })
const elements = {}
const $ = (id) =>
  (elements[id] ??= {
    replaceChildren: noop,
    add: noop,
    getContext: () => ctx,
    setAttribute: noop,
    setPointerCapture: noop,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 500 }),
    focus() {
      this.onfocus?.()
    },
  })
let time = 0,
  frame
const storage = new Map()
const sandbox = vm.createContext({
  Circuit,
  Option: class {},
  document: { querySelector: $, addEventListener: noop },
  window: {},
  localStorage: {
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v),
  },
  matchMedia: () => ({ matches: false }),
  performance: { now: () => time },
  cancelAnimationFrame: () => {
    frame = null
  },
  requestAnimationFrame: (fn) => {
    frame = fn
  },
})
vm.runInContext(
  require('node:fs').readFileSync(__dirname + '/play.js', 'utf8'),
  sandbox,
)
const read = (expression) => vm.runInContext(expression, sandbox)
const canvas = $('canvas')
function tap(i, duration = 60) {
  const event = {
    pointerId: 1,
    clientX: (i % 5) * 100 + 50,
    clientY: Math.floor(i / 5) * 100 + 50,
  }
  canvas.onpointerdown(event)
  time += duration
  canvas.onpointerup(event)
  canvas.onlostpointercapture(event)
  while (frame) frame((time += 1000))
}
tap(12, 400)
assert.equal(read('preview'), 12)
assert.equal(read('taps'), 1)
assert.match($('#status').textContent, /Tap again/)
tap(12)
assert.equal($('#next').hidden, false)
$('#next').onclick()
tap(2)
assert.equal($('#next').hidden, true)
assert.equal(read('board[12]'), 1)
$('#undo').onclick()
assert.equal(read('board[12]'), 2)
$('#hint').onclick()
canvas.onpointermove({ pointerType: 'mouse', clientX: 50, clientY: 250 })
assert.equal(read('guide'), 12)
assert.equal(read('focus'), 10)
tap(12)
assert.equal($('#next').hidden, false)
$('#next').onclick()
assert.equal(read('focus'), 6)
tap(6)
assert.equal($('#next').hidden, false)
$('#next').onclick()
canvas.onkeydown({ key: 'ArrowDown', preventDefault: noop })
assert.equal(read('focus'), 16)
console.log(
  'Fusebox touch preview, guided chains, undo and keyboard checks passed.',
)

assert.deepEqual(JSON.parse(storage.get('fuse.stars')), [1, 3])
assert.equal(storage.get('fuse.unlocked'), '4')
$('#boards').onchange({ target: { value: '2' } })
tap(12)
assert.equal(storage.get('fuse.unlocked'), '4')
assert.deepEqual(JSON.parse(storage.get('fuse.stars')), [1, 3, 2])
$('#boards').onchange({ target: { value: '4' } })
assert.equal(read('level'), 4)
console.log(
  'Fusebox replay preserves unlocked boards and awards unassisted clears.',
)
