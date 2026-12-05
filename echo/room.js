// One frame of recorded movement per physics tick. Replays never interpolate
// across the jump between the end of a loop and its beginning.
const EchoRoom = (() => {
  const width = 420,
    height = 510,
    hz = 120,
    length = 5 * hz
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  const opening = [
    [210, 145],
    [314, 179],
    [330, 319],
    [233, 389],
    [102, 331],
    [90, 184],
  ]
  // Restart the stream each loop. Two friends get identical crystal locations
  // even if they collected different numbers or took different paths last loop.
  function dailyRoute(day, loop) {
    const random = seeded(Number(day.replace(/-/g, '')) ^ Math.imul(loop, 0x9e3779b9))
    let last = loop === 1 ? { x: 210, y: 145 } : null
    return () => {
      let q
      for (let i = 0; i < 128; i++) {
        q = {
          x: 36 + random() * (width - 72),
          y: 36 + random() * (height - 72),
        }
        if (!last || (distance(last, q) > 125 && distance(last, q) < 210)) break
      }
      last = q
      return q
    }
  }
  // Daily layouts are independent of the player's path. In free play the seed
  // repeats the random stream, but safe placements still react to your echoes.
  function seeded(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
  }
  function challenge(href, today) {
    const query = new URL(href).searchParams
    const date = query.get('daily') === 'today' ? today : query.get('daily')
    const day =
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date
        ? date
        : ''
    const integer = (name, max) => {
      const value = query.get(name)
      return /^\d+$/.test(value) && Number(value) <= max ? Number(value) : null
    }
    return {
      day,
      seed: day ? null : integer('seed', 0xffffffff),
      beat: integer('beat', 999999999),
    }
  }
  function challengeURL(href, day, seed, score) {
    const url = new URL(href)
    url.search = ''
    url.hash = ''
    if (day) url.searchParams.set('daily', day)
    else if (seed != null) url.searchParams.set('seed', seed)
    if (score != null) url.searchParams.set('beat', score)
    return url.href
  }
  function create(random = Math.random, emit = () => {}, day = '') {
    const p = { x: 210, y: 279 }
    const s = {
      p,
      ghosts: [],
      path: [{ ...p }],
      frame: 0,
      loop: 1,
      score: 0,
      total: 0,
      dodges: 0,
      streak: 0,
      taken: 0,
      target: { x: 210, y: 145 },
      nextLoop: day ? dailyRoute(day, 2)() : null,
      over: '',
      collision: null,
      shield: false,
      immune: 0,
    }
    let route = day && dailyRoute(day, 1)
    function spawn() {
      if (day) {
        if (!s.taken) {
          route = dailyRoute(day, s.loop)
          s.nextLoop = dailyRoute(day, s.loop + 1)()
        }
        s.target = route()
        return
      }
      if (s.loop === 1 && s.total < opening.length) {
        const [x, y] = opening[s.total]
        s.target = { x, y }
        return
      }
      // Prefer a clear nearby route. A bounded search also works on crowded late loops.
      let best = -Infinity
      for (let i = 0; i < 32; i++) {
        const q = {
          x: 36 + random() * (width - 72),
          y: 36 + random() * (height - 72),
        }
        const d = distance(p, q)
        let clearance = 100
        for (const g of s.ghosts) {
          for (let t = 0; t <= 96; t += 24)
            clearance = Math.min(
              clearance,
              distance(q, g.path[(s.frame + t) % length]),
            )
        }
        const value =
          Math.min(75, clearance) -
          Math.abs(d - 155) * 0.65 -
          (d < 90 ? 100 : 0)
        if (value > best) {
          best = value
          s.target = q
        }
        if (d > 115 && d < 210 && clearance > 75) return
      }
    }
    function end(reason) {
      s.over = reason
      emit('end', p)
    }
    function tick(dx, dy) {
      if (s.over) return
      const speed = 305 / hz,
        scale = speed / Math.max(1, Math.hypot(dx, dy))
      p.x = clamp(p.x + dx * scale, 15, width - 15)
      p.y = clamp(p.y + dy * scale, 15, height - 15)
      s.path.push({ ...p })
      s.frame++
      if (s.immune > 0) s.immune--
      if (distance(p, s.target) < 27) {
        s.total++
        s.taken++
        const points = 10 * s.loop + 5 * Math.min(s.taken - 1, 6)
        s.score += points
        emit('gem', { ...s.target, points })
        // Greed is protective. Four pickups buy one hit, never more than one.
        if (s.taken % 4 === 0 && !s.shield) {
          s.shield = true
          emit('shield', p)
        }
        spawn()
      }
      for (const g of s.ghosts) {
        const d = distance(p, g.path[s.frame])
        if (s.frame <= 48 || s.immune) continue
        if (d < 24) {
          if (!s.shield) {
            // Capture only this encounter. Never connect the discontinuity
            // between the last frame of a loop and the first of the next.
            const from = Math.max(0, s.frame - hz)
            s.collision = {
              loop: s.ghosts.indexOf(g) + 1,
              player: s.path.slice(from),
              ghost: g.path.slice(from, s.frame + 1),
            }
            return end(
              'Caught by your echo from loop ' + s.collision.loop + '.',
            )
          }
          s.shield = false
          s.immune = hz
          s.streak = 0
          for (const echo of s.ghosts) echo.close = false
          emit('hit', p)
        }
      }
      // Pay only on escape. Running straight into a ghost earns nothing.
      // Each distinct echo is worth one dodge per loop.
      if (s.frame > 48 && !s.immune) {
        for (const g of s.ghosts) {
          if (g.grazed) continue
          const d = distance(p, g.path[s.frame])
          if (d < 44) g.close = true
          if (g.close && d >= 50) {
            g.grazed = true
            g.close = false
            s.dodges++
            s.streak++
            const points = 15 * Math.min(5, s.streak)
            s.score += points
            emit('graze', { ...p, points, streak: s.streak })
          }
        }
      }
      if (s.frame === length) {
        if (!s.taken) return end('No crystal this loop.')
        s.ghosts.push({ path: s.path })
        for (const g of s.ghosts) g.grazed = g.close = false
        s.streak = 0
        s.path = [{ ...p }]
        s.frame = 0
        s.loop++
        s.taken = 0
        spawn()
        emit('loop', p)
      }
    }
    return { s, tick }
  }
  return { width, height, hz, length, create, seeded, challenge, challengeURL }
})()
if (typeof module !== 'undefined') module.exports = EchoRoom
