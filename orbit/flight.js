const Flight = (() => {
  const W = 400,
    H = 700,
    R = 75,
    G = 245,
    step = 1 / 120
  const clamp = (n, l, h) => Math.min(h, Math.max(l, n))
  function create(emit = () => {}) {
    const s = {
      phase: 'ready',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      time: 0,
      alt: 0,
      storm: 159,
      held: false,
      orbit: null,
      last: null,
      chain: 0,
      bestChain: 0,
      stars: [],
    }
    function populate() {
      let i = s.stars.length
      while (i < 6 || s.stars[i - 1].y > -s.alt - 900) {
        const a = s.stars[i - 1]
        s.stars.push({
          i,
          x: i ? 200 + (i % 2 ? -1 : 1) * (35 + Math.sin(i * 12.77) * 31) : 205,
          y: i ? a.y - 265 - 20 * Math.sin(i * 4.1) - Math.min(i * 3, 63) : 0,
        })
        i++
      }
    }
    populate()
    function nearby() {
      let best = null,
        d = Infinity
      for (let a of s.stars.slice(-13)) {
        if (a === s.last && s.vy < 0) continue
        const r = Math.hypot(s.x - a.x, s.y - a.y)
        if (r < 187 && r < d) {
          best = a
          d = r
        }
      }
      return best
    }
    function position() {
      const o = s.orbit
      s.x = o.a.x + o.r * Math.cos(o.t)
      s.y = o.a.y + o.r * Math.sin(o.t)
    }
    function capture(a, first = false) {
      const x = s.x - a.x,
        y = s.y - a.y
      s.orbit = {
        a,
        t: first ? 2.03 : Math.atan2(y, x),
        r: first ? R : Math.hypot(x, y),
        dir: first ? 1 : x * s.vy - y * s.vx >= 0 ? 1 : -1,
      }
      if (!first) emit('catch', a)
    }
    capture(s.stars[0], true)
    position()
    function launch() {
      if (!s.orbit) return null
      const o = s.orbit,
        next = s.stars[o.a.i + 1]
      const angle = o.t + (o.dir * Math.PI) / 2
      const target = Math.atan2(next.y - s.y, next.x - s.x)
      const error = Math.abs(
        Math.atan2(Math.sin(angle - target), Math.cos(angle - target)),
      )
      const perfect = error < 0.35
      const speed = perfect ? 465 + Math.min(145, s.chain * 24) : 380
      const a = perfect ? target : angle
      return {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        perfect,
        error,
        target,
      }
    }
    // An interrupted touch is not a launch. Freeze until the next deliberate hold.
    function suspend() {
      if (s.phase !== 'play') return
      s.held = false
      s.phase = 'waiting'
    }
    function hold() {
      if (s.phase === 'over') return
      s.phase = 'play'
      s.held = true
    }
    function release() {
      if (!s.held) return
      s.held = false
      if (!s.orbit || s.phase !== 'play') return
      if (s.time < 0.16 && s.orbit.a.i === 0) s.orbit.t = Math.PI
      const shot = launch()
      s.last = s.orbit.a
      s.orbit = null
      s.vx = shot.vx
      s.vy = shot.vy
      s.chain = shot.perfect ? s.chain + 1 : 0
      s.bestChain = Math.max(s.bestChain, s.chain)
      emit(shot.perfect ? 'perfect' : 'launch', shot)
    }
    function tick() {
      if (s.phase !== 'play') return
      s.time += step
      if (s.held && !s.orbit) {
        const a = nearby()
        if (a) capture(a)
      }
      if (s.orbit) {
        const o = s.orbit
        o.r += (R - o.r) * 0.057
        o.t += o.dir * step * (2.55 + Math.min(1.45, s.alt / 4000))
        position()
      } else {
        s.vy += G * step
        s.y += s.vy * step
        s.x += s.vx * step
        if (s.x < 10 || s.x > W - 10) {
          s.x = clamp(s.x, 10, W - 10)
          s.vx *= -1
          emit('bank')
        }
      }
      s.alt = Math.max(s.alt, -s.y)
      s.storm = Math.min(
        224 - s.alt,
        s.storm - step * (s.time < 4 ? 12 : Math.min(118, 39 + s.alt / 105)),
      )
      populate()
      if (s.y >= s.storm - 4) {
        s.phase = 'over'
        emit('over')
      }
    }
    return { s, hold, release, suspend, tick, nearby, launch }
  }
  return { create, W, H, step }
})()
if (typeof module !== 'undefined') module.exports = Flight
