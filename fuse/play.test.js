// Drive the browser handlers with a deterministic animation clock.
const assert = require('node:assert/strict')
const vm = require('node:vm')
const Circuit = require('./circuit')
const source = require('node:fs').readFileSync(__dirname + '/play.js', 'utf8')
const storage = new Map([
  ['fuse.level', '31'],
  ['fuse.stars', '[1,2,3]'],
  ['fuse.sound', 'false'],
])
let focused,
  keydown,
  time = 0,
  id = 0
const frames = new Map()
function tick(ms = 1000) {
  time += ms
  const callbacks = [...frames.values()]
  frames.clear()
  for (const callback of callbacks) callback(time)
}
function finish() {
  for (let n = 0; n < 100 && frames.size; n++) tick()
  assert.equal(frames.size, 0, 'animation terminated')
}
function element() {
  const names = new Set()
  return {
    children: [],
    style: {},
    attrs: {},
    classList: {
      toggle(name, on) {
        if (on) names.add(name)
        else names.delete(name)
      },
      contains(name) {
        return names.has(name)
      },
    },
    setAttribute(k, v) {
      this.attrs[k] = String(v)
    },
    append(child) {
      this.children.push(child)
    },
    add(child) {
      this.append(child)
    },
    replaceChildren() {
      this.children = []
    },
    focus() {
      focused = this
    },
    click() {
      if (!this.hidden && !this.disabled) this.onclick()
    },
    set innerHTML(html) {
      // Each SVG wire group contains a track, current, arrow and spark.
      this.children = Array.from(html.matchAll(/<g transform=/g), () => ({
        ...element(),
        children: Array.from({ length: 4 }, element),
      }))
    },
  }
}
let elements
const $ = (key) => (elements[key] ??= element())
let copied, destination
function load(reduced = false, query = '') {
  elements = {}
  vm.runInNewContext(source, {
    Circuit,
    URL,
    location: {
      href: 'https://example.test/fuse/' + query,
      assign: (path) => {
        destination = path
      },
    },
    navigator: {
      clipboard: {
        writeText(message) {
          copied = message
        },
      },
    },
    window: {},
    Option: class {},
    document: {
      querySelector: $,
      createElement: element,
      addEventListener(type, handler) {
        if (type === 'keydown') keydown = handler
      },
    },
    localStorage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
    },
    matchMedia: () => ({ matches: reduced }),
    performance: { now: () => time },
    requestAnimationFrame(fn) {
      frames.set(++id, fn)
      return id
    },
    cancelAnimationFrame(n) {
      frames.delete(n)
    },
  })
}
const lamps = () => $('#lamps').children
const lit = () => lamps().filter((el) => el.classList.contains('on')).length
const choose = (n) => $('#boards').onchange({ target: { value: String(n) } })
const stars = () => JSON.parse(storage.get('fuse.lights.stars') || '[]')
function solve(n) {
  const puzzle = Circuit.level(n)
  for (const i of Circuit.solve(puzzle)) {
    lamps()[puzzle.nodes.indexOf(i)].click()
    finish()
  }
  assert.equal($('#next').hidden, false)
  assert.equal(lit(), puzzle.nodes.length)
}

load()
assert.equal(+$('#level').textContent, 1)
assert.equal(storage.get('fuse.level'), '31')
assert.equal(storage.get('fuse.stars'), '[1,2,3]')
assert.deepEqual(stars(), [])
assert.match($('#sound').textContent, /off/i)
const [left, middle, right] = lamps()
assert.match(left.attrs['aria-label'], /right to row 3, column 3/i)
left.onkeydown({ key: 'ArrowRight', preventDefault() {} })
assert.equal(focused, middle)
left.click()
right.click()
assert.equal(lit(), 1, 'another tap cannot interrupt a spark')
tick(300)
assert.equal($('#wires').children[0].children[3].attrs.visibility, 'visible')
$('#retry').click()
assert.equal(frames.size, 0)
assert.equal(lit(), 0)
lamps()[2].click()
finish()
assert.equal(lit(), 1, 'a wire never conducts backwards')
assert.match($('#status').textContent, /No arrows lead out/)
assert.equal($('#next').hidden, true)
keydown({ key: 'u' })
assert.equal(focused, lamps()[2])
assert.equal(lit(), 0)
solve(1)
assert.deepEqual(stars(), [1], 'undo is free')
$('#replay').click()
assert.equal(lit(), 1)
finish()
assert.equal(lit(), 3)
assert.deepEqual(stars(), [1])
$('#next').click()
keydown({ key: 'h' })
solve(2)
assert.deepEqual(
  stars(),
  [1],
  'a hinted solve unlocks the next board without a star',
)
$('#retry').click()
solve(2)
assert.deepEqual(stars(), [1, 2])
$('#next').click()
assert.equal(focused, lamps()[0])
solve(3)
$('#next').click()
solve(4)
$('#next').click()

// Two independent starts meet in the middle. Reusing a lit lamp is free.
lamps()[0].click()
finish()
assert.equal(lit(), 3)
lamps()[0].click()
assert.equal(frames.size, 0)
lamps()[2].click()
choose(1)
finish()
assert.equal(lit(), 0, 'switching boards cancels the old animation')
choose(5)
solve(5)
$('#replay').click()
finish()
assert.equal(lit(), 4)
assert.deepEqual(stars(), [1, 2, 3, 4, 5])
choose(1)
load(true)
assert.equal(
  $('#boards').children.length,
  6,
  'revisiting a lesson preserves unlocked boards across reloads',
)
lamps()[0].click()
tick(300)
assert.equal($('#wires').children[0].children[3].attrs.visibility, 'hidden')
finish()
assert.equal(lit(), 3)
assert.deepEqual(stars(), [1, 2, 3, 4, 5])
storage.delete('fuse.lights.legacyThrough')
storage.set('fuse.lights.level', '11')
storage.set('fuse.lights.unlocked', '11')
load()
assert.equal(storage.get('fuse.lights.legacyThrough'), '11')
assert.equal($('#wires').children.length, Circuit.level(11, true).edges.length)
storage.set('fuse.lights.unlocked', '12')
load()
assert.equal(storage.get('fuse.lights.legacyThrough'), '11')
choose(12)
solve(12)
const saved = new Map(storage)
load(false, '?board=42&utm_source=chat')
assert.equal($('#picker').hidden, true)
solve(42)
assert.equal($('#goal').textContent, 'Challenge complete!')
assert.deepEqual(
  storage,
  saved,
  'a shared board leaves campaign progress intact',
)
$('#share').click()
assert.match(copied, /https:\/\/example.test\/fuse\/\?board=42$/)
$('#next').click()
assert.equal(destination, './')
load(false, '?board=11&v=1')
assert.equal($('#wires').children.length, Circuit.level(11, true).edges.length)
$('#share').click()
assert.match(copied, /board=11&v=1$/)
load(false, '?board=11')
assert.equal($('#wires').children.length, Circuit.level(11).edges.length)
solve(11)
load(false, '?board=1e8')
assert.equal(
  +$('#level').textContent,
  12,
  'ignore invalid shared board numbers',
)
console.log(
  'Fusebox controls, animation, replay, hints, stars and saved progress passed.',
)
