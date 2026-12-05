const assert = require('assert').strict
const { create } = require('./flight')
const g = create()
for (let i = 0; i < 100; i++) g.tick()
assert.equal(g.s.time, 0)
g.hold()
g.release()
assert.equal(g.s.chain, 1)
g.hold()
for (let i = 0; i < 120; i++) g.tick()
assert.equal(g.s.orbit.a.i, 1)
for (let i = 0; i < 1500; i++) g.tick()
assert.equal(g.s.phase, 'over')
const run = create()
run.hold()
for (let i = 0; i < 120 * 60; i++) {
  if (run.s.orbit && run.launch().error < 0.12) run.release()
  else if (!run.s.orbit && !run.s.held) run.hold()
  run.tick()
}
assert.equal(run.s.phase, 'play')
assert(run.s.chain > 50)
console.log(
  'Slipstream opening, catch, tide and 60-second perfect route passed',
)

const interrupted = create()
interrupted.hold()
interrupted.tick()
interrupted.suspend()
const frozen = JSON.stringify(interrupted.s)
interrupted.release()
for (let i = 0; i < 120; i++) interrupted.tick()
assert.equal(JSON.stringify(interrupted.s), frozen)
interrupted.hold()
assert(interrupted.s.orbit)
interrupted.release()
assert.equal(interrupted.s.orbit, null)
interrupted.suspend()
const y = interrupted.s.y
interrupted.tick()
assert.equal(interrupted.s.y, y)
interrupted.hold()
interrupted.tick()
assert(interrupted.s.y < y)

// A held catch after a gold release must pass the nearer planet and
// arrive at the next one. Green must still work on every planet.
function fly(useGold) {
  let expected = 0
  const game = create((event, data) => {
    if (event === 'perfect') expected += data.gold ? 2 : 1
    if (event === 'catch') assert.equal(data.i, expected)
  })
  game.hold()
  for (let i = 0; i < 120 * 60; i++) {
    const orbit = game.s.orbit
    if (orbit) {
      const aim = game.launch()
      if (useGold && orbit.a.gold ? aim.gold : aim.perfect && !aim.gold)
        game.release()
    } else game.hold()
    game.tick()
  }
  assert.equal(game.s.phase, 'play')
  return game.s
}
const safe = fly(false)
const fast = fly(true)
assert.equal(safe.skips, 0)
assert(fast.skips >= 10)
assert(fast.alt > safe.alt)
console.log('Slipstream pause recovery, green route and gold skips passed')
