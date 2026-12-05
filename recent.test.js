const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const listeners = {}
const on = (name, action) => {
  listeners[name] = action
}
const base = 'https://example.org/arcade/'
const location = { href: base + 'echo/?seed=42&beat=20&utm_source=ignore' }
let recent
const localStorage = {
  getItem: () => recent,
  setItem(key, value) {
    assert.equal(key, 'arcade.recent')
    recent = value
  },
}
vm.runInNewContext(fs.readFileSync('recent.js', 'utf8'), {
  URL,
  URLSearchParams,
  location,
  localStorage,
  window: { addEventListener: on },
  document: {
    currentScript: { src: base + 'recent.js' },
    addEventListener: on,
  },
})
listeners.pageshow()
assert.equal(recent, 'echo/?beat=20&seed=42')
location.href = base + 'echo/?daily=today'
listeners.pagehide()
assert.equal(recent, 'echo/?daily=today')
recent = 'vault/'
listeners.pagehide()
assert.equal(recent, 'vault/')
location.href = base + 'gulp/classic?beat=100'
listeners.pageshow()
assert.equal(recent, 'gulp/classic.html?beat=100')
localStorage.setItem = () => {
  throw Error('Storage blocked')
}
assert.doesNotThrow(listeners.pageshow)
console.log('Last-played links, mode changes and blocked storage passed')
