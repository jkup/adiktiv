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
