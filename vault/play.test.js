const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const Vault = require('./engine')
const script = new vm.Script(fs.readFileSync(__dirname + '/play.js', 'utf8'))

// Drive actual click handlers, including URL and storage round trips.
function open(search, storage = new Map()) {
  const els = new Map()
  function el(id) {
    if (!els.has(id))
      els.set(id, {
        classList: { toggle() {} },
        style: {},
        children: Array.from({ length: 6 }, () => ({})),
        setAttribute() {},
      })
    return els.get(id)
  }
  const dice = [el('a'), el('b')]
  const page = { el, dice, url: new URL('https://example.org/vault/' + search) }
  const context = vm.createContext({
    URL,
    Vault,
    location: page.url,
    window: { addEventListener() {} },
    history: {
      replaceState(_, __, url) {
        page.url = new URL(url)
      },
    },
    document: {
      querySelector: el,
      querySelectorAll: () => dice,
      addEventListener() {},
    },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
    navigator: {
      clipboard: {
        writeText(text) {
          page.shared = new URL(text.split(' ').pop())
        },
      },
    },
  })
  script.runInContext(context)
  return page
}
function finish({ el, dice }) {
  for (let i = 0; i < 5; i++) {
    if (i) el('#roll').onclick()
    dice[0].onclick()
    el('#bank').onclick()
  }
  el('#share').onclick()
}
const daily = open('?run=today')
assert.equal(
  daily.url.searchParams.get('run'),
  new Date().toISOString().slice(0, 10),
)
finish(daily)
assert.equal(
  daily.shared.searchParams.get('run'),
  daily.url.searchParams.get('run'),
)
assert.equal(
  Vault.money(+daily.shared.searchParams.get('beat')),
  daily.el('#banked').textContent,
)
const friend = open(daily.shared.search)
assert.equal(friend.el('#recordLabel').textContent, 'To beat')
assert.equal(friend.el('#best').textContent, daily.el('#banked').textContent)
finish(friend)
assert.match(friend.el('#hint').textContent, /tie!/)
for (const [score, result] of [
  [0, /won by/],
  [999999, /short/],
]) {
  const game = open('?run=g123&beat=' + score)
  finish(game)
  assert.match(game.el('#hint').textContent, result)
  assert.equal(game.shared.searchParams.get('run'), 'g123')
}
for (const query of ['?run=r123&beat=-10', '?beat=10', '?run=g123']) {
  assert.equal(open(query).el('#recordLabel').textContent, 'Best')
}
console.log(
  'Vault daily entry, challenge links and win/tie/loss feedback passed.',
)

const store = new Map()
const stale = open('', store)
const original = open('', store)
original.dice[1].onclick()
const bag = original.el('#cash').textContent
const resume = open('', store)
assert.equal(resume.el('#cash').textContent, bag)
assert.equal(resume.el('#bank').hidden, false)
resume.el('#bank').onclick()
const second = open('', store)
assert.equal(second.el('#banked').textContent, bag)
second.el('#roll').onclick()
const diceHtml = second.dice.map((d) => d.innerHTML)
assert.deepEqual(
  open('', store).dice.map((d) => d.innerHTML),
  diceHtml,
)
stale.dice[0].onclick()
assert.deepEqual(
  stale.dice.map((d) => d.innerHTML),
  diceHtml,
)
assert.equal(stale.el('#room').textContent, '2 / 5')
const other = open('?run=g123', store)
assert.equal(other.el('#room').textContent, '1 / 5')
other.dice[0].onclick()
assert.equal(open('?run=g123&beat=50', store).el('#cash').textContent, '$200')
assert.equal(open('', store).el('#room').textContent, '2 / 5')
finish(open('?run=r987', store))
assert.equal(open('?run=r987', store).el('#room').textContent, '1 / 5')
for (const data of ['{', '{"seed":"g123","moves":[6]}']) {
  store.set('vault.moves.v1.random', data)
  assert.equal(open('', store).el('#room').textContent, '1 / 5')
}
const unavailable = {
  get() {
    throw Error('blocked')
  },
}
const privateGame = open('', unavailable)
finish(privateGame)
assert(privateGame.shared)
console.log(
  'Vault resume, save isolation, stale tabs and unavailable storage passed.',
)
