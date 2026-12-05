// Exercise browser controls against the real simulation with a no-op canvas.
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const Flight = require('./flight')
const noop = () => {}
const handlers = {}
const nodes = new Map()
const canvas = new Proxy(
  {},
  {
    get: () => () => ({ addColorStop: noop }),
  },
)
function element(id) {
  if (!nodes.has(id))
    nodes.set(id, {
      style: {},
      focus: noop,
      setAttribute: noop,
      clientWidth: 400,
      getContext: () => canvas,
    })
  return nodes.get(id)
}
let frame
const context = vm.createContext({
  Flight,
  URL,
  devicePixelRatio: 1,
  location: new URL('https://example.com/orbit/'),
  window: { addEventListener: noop },
  document: {
    querySelector: element,
    addEventListener: (type, handler) => {
      handlers[type] = handler
    },
  },
  matchMedia: () => ({ matches: false }),
  requestAnimationFrame: (fn) => {
    frame = fn
  },
})
vm.runInContext(fs.readFileSync(__dirname + '/play.js', 'utf8'), context)
const state = vm.runInContext('s', context)
let intercepted = false
handlers.keydown({
  code: 'Space',
  target: { matches: () => true },
  preventDefault: () => {
    intercepted = true
  },
})
assert.equal(intercepted, false)
assert.equal(state.phase, 'ready')

// Releasing high above the tutorial boundary must still show how to recover.
Object.assign(state, {
  phase: 'play',
  alt: 1400,
  orbit: null,
  held: false,
  y: -1400,
})
frame(10)
assert.equal(element('#hint').hidden, false)
assert.match(element('#hint').innerHTML, /Hold again/)
handlers.keydown({
  code: 'Space',
  target: { matches: () => false },
  preventDefault: noop,
})
assert.equal(state.held, true)
handlers.keyup({ code: 'Space' })
assert.equal(state.held, false)
console.log('Slipstream keyboard and high-altitude catch prompt passed')
