const assert = require('node:assert/strict')
const { runSlot, mergeLog } = require('./saves')
const data = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  },
})
for (const key of ['gulp.run', 'frenzy.run.free']) {
  const a = runSlot(key)
  a.save({ score: 15 })
  const b = runSlot(key)
  assert.deepEqual(b.read(), { score: 15 })
  b.save({ score: 30 })
  assert(a.stale())
  assert.equal(a.save({ score: 15 }), false)
  assert.deepEqual(runSlot(key).read(), { score: 30 })
  b.save(null)
  assert.equal(a.save({ score: 15 }), false)
  assert.equal(runSlot(key).read(), null)
}
const prior = { fish: 100, level: 5, combo: 8 }
const newer = { fish: 115, level: 7, combo: 8, sun: true, aces: 1 }
const here = { fish: 110, level: 5, combo: 10, aurora: true, turns: 1 }
const merged = mergeLog(newer, prior, here)
assert.equal(merged.fish, 125)
assert.equal(merged.level, 7)
assert.equal(merged.combo, 10)
assert.equal(merged.turns, 1)
assert(merged.sun && merged.aurora && merged.aces)
assert.deepEqual(mergeLog(merged, merged, merged), merged)
console.log(
  '✓ Stale tabs cannot overwrite saves, and separate dives retain both sets of unlocks',
)
