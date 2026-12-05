const assert = require('node:assert/strict')
const C = require('./circuit')

const line = C.level(1)
assert.deepEqual(C.fire(line, [], 10), [
  { burst: [10], beams: [[10, 12]] },
  { burst: [12], beams: [[12, 14]] },
  { burst: [14], beams: [] },
])
assert.deepEqual(C.fire(line, [], 14), [{ burst: [14], beams: [] }])
assert.deepEqual(C.fire(line, [14], 14), [])
assert.deepEqual(C.fire(line, [], 11), [])
assert.deepEqual(C.solve(line, [14]), [10])
assert.deepEqual(
  C.fire(C.level(2), [], 18).map((w) => w.burst),
  [[18], [8], [6], [16]],
)
assert.deepEqual(
  C.fire(C.level(3), [], 2).map((w) => w.burst),
  [[2], [12], [10, 14], [20, 24]],
)
assert.deepEqual(C.fire(C.level(4), [], 6), [
  {
    burst: [6],
    beams: [
      [6, 8],
      [6, 16],
    ],
  },
  {
    burst: [8, 16],
    beams: [
      [8, 18],
      [16, 18],
    ],
  },
  { burst: [18], beams: [] },
])
assert.deepEqual(C.solve(C.level(5), [10, 12, 22]), [14])
for (const i of [6, 8, 16, 18]) {
  assert.equal(C.fire(C.level(6), [], i).flatMap((w) => w.burst).length, 6)
}

// Independent minimum check. A tap reaches the same lights regardless of prior
// completed chains. Enumerate unions of reachable sets up to the stated budget.
function minimum(p) {
  const bits = (nodes) => nodes.reduce((m, i) => m | (1 << i), 0)
  const all = bits(p.nodes)
  const masks = p.nodes.map((start) => {
    const reachable = new Set([start])
    for (const i of reachable)
      for (const [a, b] of p.edges) if (a === i) reachable.add(b)
    const waves = C.fire(p, [], start)
    const lit = waves.flatMap((w) => w.burst)
    assert.deepEqual(new Set(lit), reachable)
    assert.equal(lit.length, reachable.size)
    return bits(lit)
  })
  let states = new Set([0])
  for (let taps = 1; taps <= 3; taps++) {
    states = new Set([...states].flatMap((m) => masks.map((n) => m | n)))
    if (states.has(all)) return taps
  }
  return Infinity
}
function verifyWires(p) {
  const occupied = new Set(p.nodes)
  assert.equal(occupied.size, p.nodes.length)
  for (const i of p.nodes) assert(Number.isInteger(i) && i >= 0 && i < 25)
  const wires = new Set()
  for (const [a, b] of p.edges) {
    assert(p.nodes.includes(a) && p.nodes.includes(b) && a !== b)
    const horizontal = Math.floor(a / 5) === Math.floor(b / 5)
    assert(horizontal || a % 5 === b % 5)
    const step = Math.sign(b - a) * (horizontal ? 1 : 5)
    for (let i = a + step; i !== b; i += step) {
      assert(!occupied.has(i), 'A wire crosses a light or another wire')
      occupied.add(i)
    }
    const key = [Math.min(a, b), Math.max(a, b)].join('-')
    assert(!wires.has(key), 'Overlapping arrows')
    wires.add(key)
  }
  assert.equal(new Set(p.edges.flat()).size, p.nodes.length)
}
// A returning player can still replay the exact original circuit.
assert.equal(
  C.level(11, true)
    .edges.map((e) => e.join('>'))
    .join(' '),
  '14>13 9>8 8>7 9>4 7>12 4>3 12>11 11>10 10>5 11>16 13>8 3>8 12>13',
)
let hiddenStarts = 0,
  downstreamLoops = 0
const seen = new Set(),
  budgets = new Set()
for (let n = 1; n <= 120; n++) {
  const p = C.level(n)
  assert.deepEqual(C.level(n), p)
  verifyWires(p)
  assert.equal(minimum(p), p.taps)
  if (p.guide !== -1) assert(C.solve(p).includes(p.guide))
  if (n > 10) {
    budgets.add(p.taps)
    // A puzzle needs a loop start if the obvious bulbs alone cannot win.
    if (
      p.nodes.filter((i) => !p.edges.some(([, b]) => b === i)).length < p.taps
    )
      hiddenStarts++
    const reach = new Map(
      p.nodes.map((i) => [
        i,
        new Set(C.fire(p, [], i).flatMap((w) => w.burst)),
      ]),
    )
    if (
      p.nodes.some(
        (i) =>
          p.nodes.some(
            (j) => j !== i && reach.get(i).has(j) && reach.get(j).has(i),
          ) && C.solve(p, reach.get(i)).length === p.taps,
      )
    )
      downstreamLoops++
  }
  seen.add(JSON.stringify(p.edges.map((e) => e.join('>')).sort()))
  const lit = []
  for (let taps = p.taps; taps > 0; taps--) {
    const path = C.solve(p, lit)
    assert.equal(path.length, taps)
    const waves = C.fire(p, lit, path[0])
    const newly = waves.flatMap((w) => w.burst)
    assert(newly.every((i) => !lit.includes(i)))
    lit.push(...newly)
  }
  assert.deepEqual(new Set(lit), new Set(p.nodes))
  assert.deepEqual(C.solve(p, lit), [])
}
assert(hiddenStarts >= 100, 'Most boards require finding a starting loop')
assert(downstreamLoops >= 50, 'Trace which loops can power other loops')
assert.equal(seen.size, 120)
assert.deepEqual(budgets, new Set([1, 2, 3]))
console.log(
  'Fusebox passed direction, fork, convergence, loop, wire layout and 120 minimum-tap checks.',
)
