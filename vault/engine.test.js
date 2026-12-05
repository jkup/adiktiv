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
