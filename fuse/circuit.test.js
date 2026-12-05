const assert = require('assert').strict
const C = require('./circuit')
const empty = () => Array(25).fill(0)
const first = C.level(1).board
const waves = C.fire(first, 12)
assert.deepEqual(waves[0].beams, [
  [12, 11],
  [12, 13],
])
assert.deepEqual(waves[1].after, empty())
assert.equal(first[12], 1)
for (let n = 1; n <= 3; n++) {
  const { guide } = C.lesson(n)
  assert.deepEqual(C.fire(C.level(n).board, guide).pop().after, empty())
}
assert.equal(C.level(2).board[12], 2)
assert.deepEqual(C.targets(C.level(2).board, 12), [2, 22, 10, 14])
assert.deepEqual(C.fire(C.level(3).board, 6)[1].beams, [
  [16, 18],
  [8, 18],
])
assert.equal(C.level(4).taps, 2)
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
