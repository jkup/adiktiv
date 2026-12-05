// Wires never move. A light switches on once and sends power along its arrows.
const Circuit = (() => {
  function fire({ nodes, edges }, lit, start) {
    const on = new Set(lit)
    if (!nodes.includes(start) || on.has(start)) return []
    const waves = []
    let burst = [start]
    while (burst.length) {
      for (const i of burst) on.add(i)
      const beams = edges.filter(([a, b]) => burst.includes(a) && !on.has(b))
      waves.push({ burst, beams })
      // Two paths can arrive together. Show both sparks, light the target once.
      burst = [...new Set(beams.map(([, b]) => b))]
    }
    return waves
  }

  // All lights reachable from one another form a group. Each group with no
  // incoming wire needs exactly one tap. Visiting in reverse DFS finish order
  // reaches these groups before anything downstream, even in a maze of loops.
  function solve({ nodes, edges }, lit = []) {
    const next = Array.from({ length: 25 }, () => [])
    for (const [a, b] of edges) next[a].push(b)
    const seen = new Set(lit)
    function visit(i, order) {
      if (seen.has(i)) return
      seen.add(i)
      for (const j of next[i]) visit(j, order)
      if (order) order.push(i)
    }
    const order = []
    for (const i of nodes) visit(i, order)
    seen.clear()
    for (const i of lit) seen.add(i)
    const starts = []
    for (const i of order.reverse()) {
      if (seen.has(i)) continue
      starts.push(i)
      visit(i)
    }
    return starts
  }

  function puzzle(edges, text, guide = -1) {
    const nodes = [...new Set(edges.flat())].sort((a, b) => a - b)
    return { nodes, edges, taps: solve({ nodes, edges }).length, guide, text }
  }

  // Each path is a sequence of lights joined by arrows. Teach direction,
  // turns, forks, joins, multiple starts and finally loops, one at a time.
  const lessons = [
    [
      [[10, 12, 14]],
      'Tap the left light. Watch the spark follow the arrows.',
      10,
    ],
    [
      [[18, 8, 6, 16]],
      'Start at the bottom right. The spark follows every turn.',
      18,
    ],
    [
      [
        [2, 12, 10, 20],
        [12, 14, 24],
      ],
      'At a fork, sparks follow both arrows. Where should you start?',
    ],
    [
      [
        [6, 8, 18],
        [6, 16, 18],
      ],
      'Two paths meet at one light. Either spark can light it.',
    ],
    [
      [
        [10, 12, 22],
        [14, 12],
      ],
      'Arrows only go one way. Find the two starting lights.',
    ],
    [
      [
        [6, 8, 18, 16, 6],
        [8, 9],
        [16, 15],
      ],
      'Try starting anywhere on the loop.',
    ],
    [
      [
        [5, 6, 16, 15, 5],
        [6, 8, 9, 19, 18, 8],
      ],
      'Only one loop sends power to the other.',
    ],
    [
      [
        [0, 2, 12, 22, 24],
        [4, 14, 12, 10, 20],
        [22, 20],
      ],
      'Find both starts. Trace the arrows backwards if you get stuck.',
    ],
    [
      [
        [2, 7, 8, 13, 12, 11, 6, 7],
        [11, 16, 18, 13],
        [16, 15],
        [18, 19],
      ],
      'Can you light both loops with one tap?',
    ],
    [
      [
        [0, 1, 11, 10, 0],
        [11, 12, 17, 22],
        [4, 14, 13, 12],
        [17, 15],
        [17, 19],
      ],
      'One start is hidden in a loop.',
    ],
  ]
  function lesson(n) {
    const [paths, text, guide] = lessons[n - 1]
    const edges = paths.flatMap((path) =>
      path.slice(1).map((to, i) => [path[i], to]),
    )
    return puzzle(edges, text, guide)
  }

  // Only join neighboring grid points. This guarantees a visible, unambiguous
  // route for each spark, with no crossed wires or arrows through other lights.
  const grid = []
  for (let i = 0; i < 25; i++) {
    if (i % 5 < 4) grid.push([i, i + 1])
    if (i < 20) grid.push([i, i + 5])
  }
  // Rings can be square or oblong. Keep an open center on the largest
  // ones so an inner branch can feed or drain the loop.
  const rings = []
  for (let i = 0; i < 25; i++) {
    for (const w of [1, 2]) {
      for (const h of [1, 2]) {
        if ((i % 5) + w > 4 || Math.floor(i / 5) + h > 4) continue
        const ring = []
        for (let x = 0; x < w; x++) ring.push(i + x)
        for (let y = 0; y < h; y++) ring.push(i + w + 5 * y)
        for (let x = w; x > 0; x--) ring.push(i + x + 5 * h)
        for (let y = h; y > 0; y--) ring.push(i + 5 * y)
        rings.push(ring)
      }
    }
  }
  function level(n, legacy = false) {
    if (n <= lessons.length) return lesson(n)
    let seed = Math.imul(n, 2654435761)
    const random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const pick = (items) => items[Math.floor(random() * items.length)]
    const difficulty = Math.min(1, (n - lessons.length) / 30)
    const count = Math.floor(10 + difficulty * 9 + random() * 5)
    const budget = n < 17 ? 1 + (n % 2) : [2, 1, 3, 2, 1, 2, 3][n % 7]

    function candidate() {
      // Grow one connected shape, then grow a tree from each starting light.
      const nodes = [12]
      while (nodes.length < count) {
        const [a, b] = pick(
          grid.filter(([i, j]) => nodes.includes(i) !== nodes.includes(j)),
        )
        nodes.push(nodes.includes(a) ? b : a)
      }
      const available = grid.filter(
        ([a, b]) => nodes.includes(a) && nodes.includes(b),
      )
      const reached = new Set()
      const edges = []
      // Begin some chains on directed rings. A second loop farther along
      // the same chain looks promising but cannot light the starting ring.
      let trees = budget
      if (!legacy) {
        const possible = rings.filter((ring) =>
          ring.every((i) => nodes.includes(i)),
        )
        const wanted = 1 + Math.floor(random() * budget)
        while (budget - trees < wanted) {
          const free = possible.filter((ring) =>
            ring.every((i) => !reached.has(i)),
          )
          if (!free.length) break
          const ring = [...pick(free)]
          if (random() < 0.5) ring.reverse()
          ring.forEach((i, k) => {
            reached.add(i)
            connect(i, ring[(k + 1) % ring.length])
          })
          trees--
        }
      }
      const seeded = reached.size
      // Give every start its own first wire so no tap is wasted on an
      // isolated light. Backtrack if a chosen pair blocks the remaining ones.
      function seedTrees() {
        if (reached.size === seeded + trees * 2) return true
        const choices = available.filter(
          ([a, b]) => !reached.has(a) && !reached.has(b),
        )
        while (choices.length) {
          const [[a, b]] = choices.splice(
            Math.floor(random() * choices.length),
            1,
          )
          reached.add(a)
          reached.add(b)
          if (seedTrees()) {
            if (random() < 0.5) connect(a, b)
            else connect(b, a)
            return true
          }
          reached.delete(a)
          reached.delete(b)
        }
        return false
      }
      if (!seedTrees()) return null
      function connect(a, b) {
        edges.push([a, b])
        const i = available.findIndex(
          ([x, y]) => x === Math.min(a, b) && y === Math.max(a, b),
        )
        available.splice(i, 1)
      }
      while (reached.size < count) {
        const [a, b] = pick(
          available.filter(([i, j]) => reached.has(i) !== reached.has(j)),
        )
        if (reached.has(a)) connect(a, b)
        else connect(b, a)
        reached.add(a)
        reached.add(b)
      }
      // Extra paths can join or loop back, but must preserve the tap budget.
      while (available.length && edges.length < count + 3) {
        const [a, b] = pick(available)
        if (random() < 0.5) connect(a, b)
        else connect(b, a)
        if (solve({ nodes, edges }).length < budget) edges.pop()
      }
      return puzzle(edges, 'Follow the arrows. Light every lamp.')
    }

    // Reproduce the original layouts for already unlocked boards and links.
    function legacyQuality(p) {
      const starts = solve(p)
      const chains = starts.map((i) => fire(p, [], i))
      const shortest = Math.min(...chains.map((waves) => waves.length))
      const forks = chains.some((waves) =>
        waves.some((w) => w.burst.length > 1),
      )
      const obvious = p.nodes.filter(
        (i) => !p.edges.some(([, b]) => b === i),
      ).length
      const wanted = n % 4 === 0 ? budget : Math.max(0, budget - 1)
      const choices = p.nodes.filter((i) => {
        const lit = fire(p, [], i).flatMap((w) => w.burst)
        return solve(p, lit).length < budget
      }).length
      return (
        Math.min(shortest, 5) +
        Number(forks) * 2 -
        3 * Math.abs(obvious - wanted) -
        (7 * choices) / count
      )
    }
    function loopQuality(p) {
      const starts = solve(p)
      const paths = p.nodes.map((i) => fire(p, [], i))
      const reach = new Map(
        paths.map((waves, k) => [p.nodes[k], waves.flatMap((w) => w.burst)]),
      )
      // Two bulbs on a loop can each reach the other. Prefer boards with
      // both upstream and downstream loops so tracing the arrows matters.
      const loop = (i) =>
        reach.get(i).some((j) => i !== j && reach.get(j).includes(i))
      const hidden = starts.filter(loop).length
      const decoy = p.nodes.some(
        (i) => loop(i) && !starts.some((j) => reach.get(i).includes(j)),
      )
      const shortest = Math.min(
        ...starts.map((i) => paths[p.nodes.indexOf(i)].length),
      )
      const winning = p.nodes.filter((i) =>
        starts.some((j) => reach.get(i).includes(j)),
      ).length
      // Independent starts should meet. A shared destination makes it
      // worth tracing a branch back before committing to the first tap.
      const overlap = starts.some((i) =>
        starts.some(
          (j) => i !== j && reach.get(i).some((v) => reach.get(j).includes(v)),
        ),
      )
      const wanted = n % 3 === 0 ? budget : Math.max(1, budget - 1)
      return (
        -6 * Math.abs(hidden - wanted) +
        5 * Number(decoy) +
        4 * Number(overlap) +
        Math.min(shortest, 5) -
        (8 * winning) / count
      )
    }
    let best,
      score = -Infinity
    for (let i = 0; i < (legacy ? 20 : 32); i++) {
      const p = candidate()
      if (!p) continue
      const q = legacy ? legacyQuality(p) : loopQuality(p)
      if (q > score) {
        best = p
        score = q
      }
    }
    if (!best) return level(n, true)
    if (!legacy && n <= 14)
      best.text = [
        'Look for a loop that no outside arrow points into.',
        'Trace the wire between the loops. Which way does it go?',
        'Work backwards from a light that two paths share.',
        'One spark is enough. Which loop feeds the rest?',
      ][n - 11]
    return best
  }
  return { level, fire, solve }
})()
if (typeof module !== 'undefined') module.exports = Circuit
