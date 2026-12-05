const V = require('./engine'),
  assert = require('assert').strict
const roll = (s, a, b) => {
  const nums = [a, b]
  return V.roll(s, () => (nums.shift() - 0.5) / 6)
}
const g = V.fresh()
roll(g, 6, 1)
assert(!V.bank(g))
assert(!roll(g, 1, 2))
assert(V.pick(g, 6))
assert.equal(g.cash, 600)
assert.equal(V.risk(g), 3)
roll(g, 1, 1)
assert.equal(V.prize(g, 1), 2400)
V.pick(g, 1)
assert(V.bank(g))
assert.equal(g.bank, 3000)
assert(V.next(g))
for (let room = 2; room <= 5; room++) {
  assert.equal(g.room, room)
  assert.deepEqual(g.used, [])
  roll(g, 1, 2)
  V.pick(g, 1)
  roll(g, 1, 3)
  assert(!V.pick(g, 1))
  V.pick(g, 3)
  roll(g, 1, 3)
  assert.equal(g.bank, 3000)
  assert.equal(g.cash, 0)
  if (room < 5) assert(V.next(g))
}
assert.equal(g.phase, 'done')
assert(!V.next(g))
const sweep = V.fresh()
let total = 0
for (let i = 1; i <= 6; i++) {
  roll(sweep, i, 7 - i)
  total += V.prize(sweep, i)
  assert(V.pick(sweep, i))
}
assert.equal(sweep.phase, 'between')
assert.equal(sweep.bank, 2 * total)
for (let used = 1; used < 6; used++) {
  let losses = 0
  for (let a = 1; a <= 6; a++)
    for (let b = 1; b <= 6; b++) {
      const s = {
        ...V.fresh(),
        used: Array.from({ length: used }, (_, i) => i + 1),
      }
      roll(s, a, b)
      losses += s.phase === 'between'
    }
  assert.equal(losses, used * used)
}
console.log(
  'Vault Zero payouts, banking, alarms, sweep, five-vault ending and all risk odds passed.',
)

// Cashing out, getting caught and overstaying all settle a bonus differently.
function collect(room, faces) {
  const s = { ...V.fresh(), room }
  for (const face of faces) {
    roll(s, face, (face % 6) + 1)
    assert(V.pick(s, face))
  }
  return s
}
const pair = collect(2, [2, 5])
assert.equal(V.bonus(pair), 2400)
const haul = pair.cash + 2400
V.bank(pair)
assert.equal(pair.bank, haul)
V.next(pair)
assert.deepEqual(pair.hauls, [haul])
const timed = collect(3, [1, 2, 3])
assert.equal(V.bonus(timed), 3200)
roll(timed, 4, 5)
assert.equal(V.bonus(timed), 0)
V.pick(timed, 4)
assert.equal(V.bonus(timed), 0)
const odd = collect(4, [1, 3, 5])
assert.equal(V.bonus(odd), 6000)
roll(odd, 1, 5)
assert(odd.busted)
assert.deepEqual(odd.hauls, [0])
assert.equal(odd.bank, 0)
const last = collect(5, [1, 2, 3, 4, 5])
assert.equal(V.bonus(last), 9000)
const bag = last.cash
roll(last, 6, 5)
const gain = V.prize(last, 6)
V.pick(last, 6)
assert.equal(last.bank, (bag + gain) * 2 + 9000)
assert.equal(last.phase, 'done')
console.log('Vault contracts and haul receipts passed.')

function challengeStart(seed, picks) {
  const s = V.fresh()
  for (let i = 0; i < picks; i++) {
    assert(V.rollChallenge(s, seed))
    if (s.busted) break
    assert(
      V.pick(
        s,
        s.dice.find((n) => V.prize(s, n)),
      ),
    )
  }
  if (!s.busted) assert(V.bank(s))
  assert(V.next(s))
  assert(V.rollChallenge(s, seed))
  return s.dice
}
const guided = V.fresh()
V.rollChallenge(guided, 'g123')
assert.deepEqual(guided.dice, [2, 5])
const unique = new Set()
for (let i = 0; i < 200; i++) {
  const seed = 'r' + i
  const dice = challengeStart(seed, 1)
  assert.deepEqual(dice, challengeStart(seed, 4))
  unique.add(dice.join(''))
}
assert(unique.size >= 32)
assert.deepEqual(
  challengeStart('2026-12-05', 2),
  challengeStart('2026-12-05', 3),
)
console.log('Vault daily rolls match across different banking decisions.')
