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
      skips: 0,
      bypass: null,
      stars: [],
    }
    function populate() {
      let i = s.stars.length
      while (i < 6 || s.stars[i - 1].y > -s.alt - 900) {
        const a = s.stars[i - 1]
        s.stars.push({
          i,
          gold: i >= 3 && (i % 5 === 3 || i % 11 === 7),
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
        if (s.vy < 0 && (a === s.last || a === s.bypass)) continue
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
      s.bypass = null
      if (!first) emit('catch', a)
    }
    capture(s.stars[0], true)
    position()
    function launch() {
      if (!s.orbit) return null
      const o = s.orbit,
        next = s.stars[o.a.i + 1]
      // The painted windows and launch test share the same angles, even
      // while the capture radius is settling into its circular orbit.
      const dx = next.x - o.a.x,
        dy = next.y - o.a.y
      const mid =
        Math.atan2(dy, dx) -
        o.dir * Math.acos(Math.min(1, o.r / Math.hypot(dx, dy)))
      const delta = (o.t - mid) * o.dir
      const offset = Math.atan2(Math.sin(delta), Math.cos(delta))
      const greenWidth = 0.35,
        goldWidth = 0.15,
        goldOffset = 0.69
      const gold = o.a.gold && Math.abs(offset - goldOffset) <= goldWidth
      const error = Math.abs(offset)
      const perfect = gold || error <= greenWidth
      const windows = {
        mid,
        greenWidth,
        goldWidth,
        goldMid: mid + o.dir * goldOffset,
      }
      if (gold) {
        // Fly through the usual catch zone. Solve for the planet beyond
        // it under the same semi-implicit gravity used by tick().
        const far = s.stars[o.a.i + 2],
          duration = 0.8
        return {
          vx: (far.x - s.x) / duration,
          vy: (far.y - s.y) / duration - (G * (duration + step)) / 2,
          perfect,
          gold,
          error,
          windows,
        }
      }
      const speed = perfect ? 465 + Math.min(145, s.chain * 24) : 380
      const angle = perfect
        ? Math.atan2(next.y - s.y, next.x - s.x)
        : o.t + (o.dir * Math.PI) / 2
      return {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        perfect,
        gold,
        error,
        windows,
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
      if (shot.gold) {
        s.skips++
        s.bypass = s.stars[s.last.i + 1]
      }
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
