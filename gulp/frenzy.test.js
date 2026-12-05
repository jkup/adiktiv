// Exercise the actual menu click path, including the browser clipboard fallback.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const noop = () => {}
function element() {
  return {
    children: [],
    append(child) {
      this.children.push(child)
    },
    prepend(child) {
      this.children.unshift(child)
    },
    replaceChildren() {
      this.children = []
    },
    select() {
      this.selected = true
    },
    getContext: () => ({ setTransform: noop }),
    close: noop,
    focus: noop,
    setAttribute: noop,
    showModal: noop,
  }
}
async function test() {
  const nodes = new Map()
  function find(q) {
    if (q === '#copy input') return null
    if (!nodes.has(q)) nodes.set(q, element())
    return nodes.get(q)
  }
  let copied
  const context = vm.createContext({
    ...require('./saves'),
    followRun: noop,
    Hunt: require('./hunt'),
    makeRewind: require('./rewind'),
    location: {
      href: 'https://example.org/gulp/?dive=123&beat=50',
      search: '?dive=123&beat=50',
    },
    URL,
    navigator: {
      clipboard: {
        writeText(text) {
          copied = text
        },
      },
    },
    window: { addEventListener: noop },
    document: {
      querySelector: find,
      createElement: element,
      addEventListener: noop,
    },
    matchMedia: () => ({ matches: true }),
    devicePixelRatio: 1,
    requestAnimationFrame: noop,
    Art: { sea: noop },
    Juice: { mute: noop, trail: noop, reset: noop, unlock: noop },
  })
  vm.runInContext(fs.readFileSync(__dirname + '/frenzy.js', 'utf8'), context)
  vm.runInContext('s.score = 60', context)
  find('#pause').onclick()
  assert.match(find('#copy').children[0].textContent, /beat 50 by 10/)
  const b = find('#buttons').children.find(
    (el) => el.textContent === 'Copy challenge',
  )
  await b.onclick({ currentTarget: b })
  assert.match(copied, /https:\/\/example.org\/gulp\/\?dive=123&beat=60$/)
  assert.match(b.textContent, /Copied/)
  delete context.navigator.clipboard
  await b.onclick({ currentTarget: b })
  const fallback = find('#copy').children.at(-1)
  assert.equal(fallback.value, copied.replace('\n', ' '))
  assert(fallback.selected)
  console.log(
    '✓ Frenzy menu copies the new score and offers manual selection without clipboard access',
  )
}
test().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
