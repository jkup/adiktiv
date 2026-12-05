// A pulse always resolves a whole wave before looking for the next targets.
// This makes crossing beams and simultaneous hits independent of scan order.
const Circuit = (() => {
  const size = 5
  function targets(board, i) {
    const found = []
    for (const step of [-5, 5, -1, 1]) {
      for (let j = i + step; j >= 0 && j < 25; j += step) {
        if (Math.abs(step) === 1 && Math.floor(j / 5) !== Math.floor(i / 5))
          break
        if (board[j]) {
          found.push(j)
          break
        }
      }
    }
    return found
  }
  function fire(board, i) {
    if (!board[i]) return []
    const a = board.slice(),
      waves = []
    let burst = [i]
    while (burst.length) {
      for (const b of burst) a[b] = 0
      const beams = burst.flatMap((b) => targets(a, b).map((t) => [b, t]))
      const hits = new Set()
      for (const [, t] of beams) {
        a[t] = Math.max(0, a[t] - 1)
        hits.add(t)
      }
      const next = [...hits].filter((t) => !a[t])
      waves.push({ burst, beams, next, after: a.slice() })
      burst = next
    }
    return waves
  }
  function solve(board, limit) {
    if (!board.some(Boolean)) return []
    const missed = new Map()
    function search(a, left) {
      if (!a.some(Boolean)) return []
      if (!left) return null
      const key = a.join('')
      if ((missed.get(key) || 0) >= left) return null
      const options = []
      a.forEach((n, i) => {
        if (!n) return
        const w = fire(a, i),
          end = w[w.length - 1].after
        options.push({ i, end, cost: end.reduce((x, y) => x + y, 0) })
      })
      options.sort((x, y) => x.cost - y.cost)
      for (const { i, end } of options) {
        const rest = search(end, left - 1)
        if (rest) return [i, ...rest]
      }
      missed.set(key, left)
      return null
    }
    for (let n = 1; n <= limit; n++) {
      const path = search(board, n)
      if (path) return path
    }
    return null
  }
  // Each opening isolates one rule before the larger generated circuits.
  const lessons = [
    [
      '00000/00000/01110/00000/00000',
      1,
      12,
      'Tap the middle battery. Its sparks will pop both 1s.',
    ],
    [
      '00100/00000/10201/00000/00100',
      1,
      12,
      'Tap the 2. A tap pops any number. Sparks fly across gaps in straight lines.',
    ],
    [
      '00000/01010/00000/01020/00000',
      1,
      6,
      'Tap the top left 1. Watch two sparks meet at the 2 and pop it together.',
    ],
    [
      '00000/10200/00000/01021/00000',
      2,
      -1,
      'Two separate rows, two taps. Which batteries need more than one spark?',
    ],
    [
      '00100/01010/10201/02020/00100',
      2,
      -1,
      'Set up a chain. A single spark turns a 2 into a 1 for your next tap.',
    ],
    [
      '00100/02120/11211/02120/00100',
      1,
      -1,
      'One tap, one big chain. Look for a battery that can start several sparks.',
    ],
    [
      '00100/02120/11311/02120/00100',
      1,
      -1,
      'A 3 needs three sparks or one direct tap. Can you clear the whole diamond?',
    ],
    [
      '01010/12021/00300/12021/01010',
      2,
      -1,
      'Sparks only travel up, down, left and right. Which battery is isolated?',
    ],
  ]
  function lesson(n) {
    const entry = lessons[n - 1]
    return entry && { guide: entry[2], text: entry[3] }
  }
  function level(n) {
    if (lesson(n)) {
      const [layout, taps] = lessons[n - 1]
      return { board: Array.from(layout.replace(/\//g, ''), Number), taps }
    }
    let seed = Math.imul(n, 2654435761)
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const taps = n < 12 ? 2 : n < 20 ? 3 : 4
    let best
    for (let attempt = 0; attempt < 22; attempt++) {
      const board = Array.from({ length: 25 }, () => {
        if (rand() < 0.27) return 0
        const v = rand()
        return v < 0.68 - 0.09 * taps ? 1 : v < 0.97 - 0.05 * taps ? 2 : 3
      })
      if (board.filter(Boolean).length < 12) continue
      const solution = solve(board, taps)
      if (!solution) continue
      if (!best || solution.length > best.taps)
        best = { board, taps: solution.length }
      if (solution.length === taps) return best
    }
    return (
      best || {
        board: '0221102113330010020201031'.split('').map(Number),
        taps: 2,
      }
    )
  }
  return { size, targets, fire, solve, level, lesson }
})()
if (typeof module !== 'undefined') module.exports = Circuit
