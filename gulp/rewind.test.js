const assert = require('assert').strict
const Hunt = require('./hunt')
const makeRewind = require('./rewind')
const clone = (s) => JSON.parse(JSON.stringify(s))
const g = Hunt.create(11),
  tape = makeRewind(Hunt)
g.launch(-Math.PI / 2)
tape.record(g.s)
while (g.s.phase === 'moving') {
  g.step()
  tape.record(g.s)
}
assert.equal(g.s.phase, 'aim')
const split = tape.frames.findIndex((f) => f.combo === 5)
const past = tape.seek(split)
const restored = makeRewind(Hunt)
restored.restore(clone(tape.save()))
assert.equal(restored.index, split)
assert.deepEqual(restored.seek(restored.end), g.s)
assert.deepEqual(restored.seek(split), past)
assert(restored.max < restored.end)
console.log('✓ Reload reconstructs the exact shot, split and cancel point')
const fork = Hunt.create(11, undefined, past)
const f = past.fish.find((f) => f.crown)
assert(fork.redirect(Math.atan2(f.y - past.player.y, f.x - past.player.x)))
while (past.phase === 'moving') fork.step()
assert.equal(past.phase, 'pick')
assert.equal(past.score, 4100)
assert.equal(tape.seek(split).score, 1600)
assert.equal(tape.seek(0).score, 0)
assert.equal(tape.seek(0).player.k, 0)
assert.equal(tape.seek(0).fish.length, 17)
console.log(
  '✓ A branch restores prey and growth, keeps the combo and cannot mutate history',
)
const last = Hunt.create(42)
last.s.shots = 1
last.launch(0)
tape.clear()
tape.record(last.s)
while (last.s.phase === 'moving') {
  last.step()
  tape.record(last.s)
}
assert.equal(last.s.phase, 'over')
assert.equal(tape.seek(tape.max).phase, 'moving')
assert.equal(tape.seek(tape.end).phase, 'over')
console.log('✓ A final miss can be rescued or cancelled')
const day = (seed) => Hunt.create(seed, undefined, undefined, true).s
assert.deepEqual(day(20261205), day(20261205))
assert.notDeepEqual(day(20261205).fish, day(20261206).fish)
console.log('✓ Daily openings vary by seed and reproduce exactly')
for (const perk of Object.keys(Hunt.perks)) {
  const lesson = Hunt.create(101)
  Object.assign(lesson.s, {
    phase: 'pick',
    choices: [perk],
    player: { k: 2 },
    growth: 1,
  })
  assert(lesson.choose(perk))
  const h = makeRewind(Hunt)
  lesson.launch(-Math.PI / 2)
  h.record(lesson.s)
  while (lesson.s.phase === 'moving') {
    lesson.step()
    h.record(lesson.s)
  }
  assert.equal(lesson.s.phase, 'aim')
  assert(h.junction() > 0 && h.junction() < h.max)
  const turn = h.seek(h.junction())
  const replay = makeRewind(Hunt)
  replay.restore(clone(h.save()))
  assert.equal(replay.junction(), h.junction())
  const branch = Hunt.create(null, undefined, turn)
  assert(branch.redirect(0))
  while (turn.phase === 'moving') branch.step()
  assert.equal(turn.phase, 'pick')
  assert.equal(turn.shots, turn.shotsMax - 1)
  assert(turn.combo >= 6)
}
console.log(
  '✓ The marked rewind clears reef two in one shot with every first power',
)
const free = (seed) => Hunt.create(seed, undefined, undefined, false, false).s
assert.notDeepEqual(free(101).fish, free(102).fish)
assert.deepEqual(free(101), free(101))
assert.equal(day(101).guided, false)
console.log(
  '✓ Fresh free dives vary after the lessons and remain reproducible on retry',
)
