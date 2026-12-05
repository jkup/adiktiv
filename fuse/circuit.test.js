const assert = require('assert').strict
const C = require('./circuit')
const empty = () => Array(25).fill(0)
const first = C.level(1).board
const waves = C.fire(first, 12)
assert.equal(waves.length, 5)
assert.deepEqual(waves[4].after, empty())
assert.equal(first[12], 1)
const b = empty()
for (const i of [0, 4, 5, 10, 20]) b[i] = 1
assert.deepEqual(C.targets(b, 4), [0])
assert.deepEqual(C.targets(b, 0), [5, 4])
assert.deepEqual(C.fire(b, 5).pop().after, empty())
const square = empty()
square[0] = square[4] = square[20] = 1
square[24] = 2
assert.deepEqual(
  C.fire(square, 0).map((w) => w.burst.length),
  [1, 2, 1],
)
const seen = new Set()
for (let n = 1; n <= 100; n++) {
  const { board, taps } = C.level(n)
  assert.deepEqual(C.level(n), { board, taps })
  seen.add(board.join(''))
  const path = C.solve(board, taps)
  assert.equal(path.length, taps)
  assert.deepEqual(
    path.reduce((a, i) => C.fire(a, i).pop().after, board),
    empty(),
  )
}
assert(seen.size >= 95)
console.log('Fusebox passed wave, targeting and 100-board minimum-tap checks.')
