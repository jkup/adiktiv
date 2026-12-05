const assert = require('assert').strict
const R = require('./engine')
function run(g, frames) {
  for (let i = 0; i < frames; i++) g.step()
}
function fish(k, x, y) {
  return { k, x, y, r: R.radii[k], vx: 0, vy: 0, tilt: 0, danger: 0, age: 1 }
}
function test(name, fn) {
  fn()
  console.log('✓', name)
}
test('Opening shot teaches a two-step chain', () => {
  const g = R.create()
  run(g, 600)
  assert.equal(g.s.score, 0)
  assert(g.drop(260))
  assert(!g.drop(260))
  run(g, 240)
  assert.equal(g.s.score, 50)
  assert.equal(g.s.longest, 2)
  assert.equal(g.s.charge, 2)
})
test('Swapping twice preserves the queue and costs no drops', () => {
  const g = R.create()
  assert(g.swap())
  assert.equal(g.s.current, 0)
  assert(g.swap())
  assert.equal(g.s.current, 1)
  assert.equal(g.s.drops, 0)
})
test('Wall drops stay inside and falling through the limit is safe', () => {
  const g = R.create()
  g.s.fish = []
  g.drop(-500)
  run(g, 400)
  assert.equal(g.s.fish[0].x, R.radii[1])
  assert(!g.s.over)
})
test('A whale pair cashes out and the multiplier caps at eight', () => {
  const g = R.create()
  Object.assign(g.s, {
    fish: [fish(9, 110, 520), fish(9, 320, 520)],
    chain: 9,
    last: g.s.time,
  })
  g.step()
  assert.equal(g.s.whales, 1)
  assert.equal(g.s.score, 2560 * 8)
  assert.equal(g.s.fish.length, 0)
  assert(g.drop(220))
})
test('A full Whirlpool spends its charge once and resets danger', () => {
  const g = R.create()
  assert(!g.stir())
  g.s.charge = R.capacity
  g.s.fish[0].danger = 1
  assert(g.stir())
  assert(!g.stir())
  assert(g.s.fish.every((p) => p.vy < 0 && !p.danger))
})
test('Sustained overflow ends play once and freezes the board', () => {
  let ends = 0
  const g = R.create(Math.random, (event) => {
    if (event === 'over') ends++
  })
  g.s.fish = []
  // Hold a piece over the line to isolate the grace timer from gravity.
  const p = fish(0, 200, 80)
  g.s.fish.push(p)
  for (let i = 0; i < 239; i++) {
    p.y = 80
    p.vy = 0
    g.step()
  }
  assert(!g.s.over)
  for (let i = 0; i < 5; i++) {
    p.y = 80
    p.vy = 0
    g.step()
  }
  const time = g.s.time
  run(g, 60)
  assert.equal(g.s.time, time)
  assert.equal(ends, 1)
  assert(!g.drop(20))
  assert(!g.swap())
})
test('Seeded full run conserves creature value across merges and stays finite', () => {
  let seed = 1,
    value = 0
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const g = R.create(random)
  const total = () => g.s.fish.reduce((v, p) => v + 2 ** p.k, g.s.whales * 1024)
  value = total()
  for (let i = 0; i < 350 && !g.s.over; i++) {
    value += 2 ** g.s.current
    assert(g.drop(random() * R.W))
    run(g, 90)
    assert.equal(total(), value)
    assert(
      g.s.fish.every(
        (p) => Number.isFinite(p.y) && p.x >= p.r && p.x <= R.W - p.r,
      ),
    )
  }
  assert(g.s.over)
})
test('Swap hints distinguish an exposed match from one buried under another fish', () => {
  const pile = [fish(0, 220, 618), fish(1, 220, 570)]
  assert(!R.canMatch(pile, 0))
  assert(R.canMatch(pile, 1))
  assert.equal(R.landing(pile, 1, 220).match, pile[1])
  assert.equal(R.landing(pile, 1, 220).y, 570 - 2 * R.radii[1])
  assert.equal(R.landing(pile, 0, -100).x, R.radii[0])
})
