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

// The first hoop is visible before the second spring. A centered tap misses,
// while a drawn slope reaches it on the actual trajectory shown by the guide.
for (const tilt of [false, true]) {
  const events = []
  const game = Ink.create(
    () => 0.45,
    (type) => events.push(type),
  )
  const s = game.s
  game.pad(200, 400)
  advance(game, () => s.hoop !== null)
  if (tilt) game.pad(248, 440, 106, -60)
  else game.pad(301, 410)
  const before = JSON.stringify({ s, events })
  const { dots, points } = game.preview()
  assert.equal(points, tilt ? 100 : 0)
  assert.equal(JSON.stringify({ s, events }), before)
  assert.equal(
    dots.some((p) => Math.hypot(p.x - s.hoop.x, p.y - s.hoop.y) < 40),
    tilt,
  )
  advance(game, () => s.hits === 2 && s.vy >= 0)
  assert.equal(s.trickPoints, tilt ? 100 : 0)
  assert.equal(events.includes('trick'), tilt)
}

// A rocket's star magnet cannot vacuum a hoop. A real wall shot adds a
// bonus, doubles the second hoop and leaves a streak that a miss resets.
const k = Ink.create(() => 0.3)
Object.assign(k.s, {
  phase: 'play',
  x: 378,
  y: 250,
  vx: 350,
  vy: -950,
  tilted: true,
  streak: 1,
  rocket: 1,
  hoop: { x: 338, y: 150 },
})
k.step()
assert.equal(k.s.tricks, 0)
advance(k, () => k.s.tricks === 1)
assert.equal(k.s.banks, 1)
assert.equal(k.s.trickPoints, 320)
assert.equal(k.s.bestStreak, 2)
advance(k, () => k.s.hoop !== null)
k.s.hoop.x = -500
k.pad(k.s.x, 405)
// Simulate the apex of a missed shot.
k.s.vy = -1
k.step()
assert.equal(k.s.streak, 0)
assert.equal(k.s.bestStreak, 2)
console.log('Ink Bounce hoop, trajectory, wall shot and streak checks passed')

// A grazing shot can score between drawn dots. A wall rebound earns
// a different bonus. Both previews must match the actual scoring tick.
for (const [x, y, tilt, expected, banked] of [
  [170, 335, -70, 100, false],
  [194, 365, 70, 160, true],
]) {
  const game = Ink.create(() => 0.45)
  game.pad(200, 400)
  advance(game, () => game.s.hoop !== null)
  game.pad(x, y, 106, tilt)
  const preview = game.preview()
  assert.equal(preview.points, expected)
  assert.equal(preview.banked, banked)
  if (!banked) {
    const hoop = game.s.hoop
    assert(
      !preview.dots.some((p) => Math.hypot(p.x - hoop.x, p.y - hoop.y) <= 40),
    )
  }
  advance(game, () => game.s.tricks === 1)
  assert.equal(game.s.trickPoints, preview.points)
  assert.equal(game.s.banks, Number(preview.banked))
}
