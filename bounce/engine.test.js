const assert = require('assert').strict
const Ink = require('./engine')
function advance(g, until) {
  for (let i = 0; i < 1500 && !until(); i++) g.step()
  assert(until())
}
const g = Ink.create(() => 0.45)
g.pad(200, 400)
advance(g, () => g.s.hits === 1)
assert.equal(g.s.combo, 1)
assert.equal(g.s.pad, null)
advance(g, () => g.s.phase === 'over')
assert(g.score() > 0)
const high = g.score()
g.step()
assert.equal(g.score(), high)
const h = Ink.create(() => 0.5)
h.pad(140, 380, 120, 60)
advance(h, () => h.s.hits === 1)
assert(h.s.vx > 200)
const j = Ink.create(() => 0.6)
for (let i = 0; i < 3; i++) {
  j.s.x = 200
  j.s.y = j.s.cam + 240
  j.s.vy = 60
  j.s.vx = 0
  j.pad(200, 380)
  advance(j, () => j.s.hits === i + 1)
}
assert(j.s.rocket > 0)
assert(j.s.vy < -1400)
const a = Ink.create(() => 0.3)
a.pad(200, 400)
for (let i = 0; i < 3600; i++) {
  if (a.s.vy > 0 && a.s.y - a.s.cam > 290) a.pad(a.s.x, a.s.y - a.s.cam + 28)
  a.step()
}
assert(a.s.hits >= 15)
assert(a.s.stars > 0)
console.log(
  'Ink Bounce passed. Simulated 30 seconds:',
  a.s.hits,
  'bounces,',
  a.s.stars,
  'stars,',
  a.score(),
  'points',
)
