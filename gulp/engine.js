// World coordinates are independent of the display and its pixel density.
const Reef = (() => {
  const names = [
    'Jelly',
    'Puffer',
    'Clownfish',
    'Turtle',
    'Octopus',
    'Crab',
    'Tang',
    'Ray',
    'Shark',
    'Whale',
  ]
  const radii = [21, 27, 34, 42, 51, 61, 72, 84, 97, 112]
  const W = 430,
    H = 640,
    line = 105,
    dt = 1 / 120,
    capacity = 12
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  // The first contact along a vertical drop also powers the swap suggestion.
  function landing(fish, k, aim) {
    const r = radii[k],
      x = clamp(aim, r, W - r)
    let y = H - r,
      match = null
    for (const p of fish) {
      const span = (r + p.r) ** 2 - (p.x - x) ** 2
      if (span < 0) continue
      const contact = p.y - Math.sqrt(span)
      if (contact >= y) continue
      y = contact
      match = p.k === k ? p : null
    }
    return { x, y, r, match }
  }
  function canMatch(fish, k) {
    return fish.some((p) => p.k === k && landing(fish, k, p.x).match)
  }
  function create(random = Math.random, emit = () => {}) {
    const s = {
      fish: [],
      score: 0,
      time: 0,
      ready: 0,
      charge: 0,
      chain: 0,
      last: -10,
      over: false,
      highest: 2,
      bag: [],
      whales: 0,
      drops: 0,
      longest: 0,
    }
    function add(k, x, y, vx = 0, vy = 0) {
      const p = { k, x, y, vx, vy, r: radii[k], age: 0, danger: 0, tilt: 0 }
      s.fish.push(p)
      return p
    }
    function draw() {
      if (!s.bag.length) {
        s.bag = [
          0,
          0,
          1,
          1,
          2,
          2,
          random() < 0.5 ? 0 : 1,
          s.highest >= 4 ? 3 : 2,
        ]
        if (s.highest >= 6) s.bag.push(4)
      }
      return s.bag.splice(Math.floor(random() * s.bag.length), 1)[0]
    }
    function drop(x) {
      if (s.over || s.time < s.ready) return false
      const r = radii[s.current]
      add(s.current, clamp(x, r, W - r), 53, 0, 95)
      s.drops++
      s.current = s.next
      s.next = draw()
      s.ready = s.time + 0.44
      return true
    }
    function stir() {
      if (s.over || s.charge < capacity) return false
      s.charge = 0
      for (const p of s.fish) {
        p.vx = (W / 2 - p.x) * 1.4 + (random() - 0.5) * 620
        p.vy = -170 - random() * 380
        p.danger = 0
      }
      emit('stir')
      return true
    }
    function merge(a, b) {
      const k = a.k + 1,
        x = (a.x + b.x) / 2,
        y = (a.y + b.y) / 2
      s.fish.splice(s.fish.indexOf(a), 1)
      s.fish.splice(s.fish.indexOf(b), 1)
      s.chain = s.time - s.last < 1.35 ? s.chain + 1 : 1
      s.last = s.time
      s.longest = Math.max(s.longest, s.chain)
      const points = 5 * 2 ** (k - 1) * Math.min(s.chain, 8)
      s.score += points
      s.charge = Math.min(capacity, s.charge + 1)
      if (k < names.length) {
        const r = radii[k]
        add(
          k,
          clamp(x, r, W - r),
          Math.min(H - r, y),
          (a.vx + b.vx) * 0.25,
          -105,
        )
        s.highest = Math.max(s.highest, k)
      } else s.whales++
      emit('merge', { x, y, k, points, chain: s.chain })
    }
    function walls(p) {
      if (p.x < p.r) {
        p.x = p.r
        p.vx = Math.max(p.vx, -0.24 * p.vx)
      }
      if (p.x > W - p.r) {
        p.x = W - p.r
        p.vx = Math.min(p.vx, -0.24 * p.vx)
      }
      if (p.y > H - p.r) {
        p.y = H - p.r
        if (p.vy > 0) p.vy = p.vy > 70 ? -0.18 * p.vy : 0
        p.vx *= 0.94
      }
    }
    function step() {
      if (s.over) return
      s.time += dt
      const f = s.fish
      for (const p of f) {
        p.age += dt
        p.vy += 1250 * dt
        p.vx *= 0.999
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.tilt = clamp(p.tilt * 0.975 + ((p.vx * dt) / p.r) * 0.25, -0.55, 0.55)
        walls(p)
      }
      // Resolve contacts repeatedly so stacks can support one another.
      for (let pass = 0; pass < 7; pass++) {
        outer: for (let i = 0; i < f.length; i++) {
          const a = f[i]
          for (let j = i + 1; j < f.length; j++) {
            const b = f[j],
              dx = b.x - a.x,
              dy = b.y - a.y,
              r = a.r + b.r
            if (Math.abs(dx) > r || Math.abs(dy) > r) continue
            const d = Math.hypot(dx, dy)
            if (d > r) continue
            if (a.k === b.k) {
              merge(a, b)
              i--
              continue outer
            }
            const nx = d ? dx / d : 1,
              ny = d ? dy / d : 0,
              w = (b.r * b.r) / (a.r * a.r + b.r * b.r)
            const push = (r - d) * 0.84
            a.x -= nx * push * w
            a.y -= ny * push * w
            b.x += nx * push * (1 - w)
            b.y += ny * push * (1 - w)
            const u = b.vx - a.vx,
              v = b.vy - a.vy,
              n = u * nx + v * ny
            if (n >= 0) continue
            const impulse = -n * (n < -80 ? 1.22 : 1)
            const friction = clamp(
              (v * nx - u * ny) * 0.14,
              -impulse * 0.19,
              impulse * 0.19,
            )
            const ix = nx * impulse + ny * friction,
              iy = ny * impulse - nx * friction
            a.vx -= ix * w
            a.vy -= iy * w
            b.vx += ix * (1 - w)
            b.vy += iy * (1 - w)
          }
        }
        for (const p of f) walls(p)
      }
      for (const p of f) {
        p.danger = p.age > 0.65 && p.y - p.r < line ? p.danger + dt : 0
        if (p.danger >= 2) {
          s.over = true
          emit('over')
          break
        }
      }
    }
    for (const [k, x, y] of [
      [2, 45, 600],
      [1, 111, 610],
      [3, 184, 590],
      [0, 252, 606],
      [2, 315, 596],
      [1, 395, 609],
      [0, 87, 535],
      [1, 263, 532],
      [0, 365, 535],
    ])
      add(k, x, y)
    s.highest = 3
    s.current = 1
    s.next = 0
    for (let i = 0; i < 180; i++) step()
    function swap() {
      if (s.over || s.current === s.next) return false
      const old = s.current
      s.current = s.next
      s.next = old
      return true
    }
    return { s, step, drop, stir, swap }
  }
  return {
    names,
    radii,
    W,
    H,
    line,
    dt,
    capacity,
    clamp,
    landing,
    canMatch,
    create,
  }
})()
if (typeof module !== 'undefined') module.exports = Reef
