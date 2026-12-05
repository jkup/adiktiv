// All motion uses world coordinates. The camera only scrolls upward.
const Ink = (() => {
  const W = 400,
    H = 620,
    R = 21,
    dt = 1 / 120
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  function create(random = Math.random, emit = () => {}) {
    const s = {
      x: 200,
      y: 245,
      vx: 0,
      vy: 0,
      cam: 0,
      top: 245,
      pad: null,
      phase: 'ready',
      time: 0,
      hits: 0,
      combo: 0,
      stars: 0,
      items: [],
      nextY: 65,
      rocket: 0,
    }
    function populate() {
      while (s.nextY > s.cam - 500) {
        s.items.push({
          x: s.nextY === 65 ? 200 : 50 + random() * 300,
          y: s.nextY,
        })
        s.nextY -= 140 + random() * 90
      }
      s.items = s.items.filter((a) => a.y < s.cam + H + 25)
    }
    populate()
    function score() {
      return Math.floor((245 - s.top) / 10) + s.stars * 5
    }
    function pad(x, y, dx = 0, dy = 0) {
      if (s.phase === 'over') return
      const max = Math.max(105, 182 - s.hits * 3)
      const drag = Math.abs(dx) > 24
      const w = drag ? clamp(Math.abs(dx), 88, max) : max * 0.82
      const slope = drag ? clamp(dy / dx, -0.68, 0.68) : 0
      const cx = drag ? x + (Math.sign(dx) * w) / 2 : x
      let cy = drag ? y + (Math.sign(dx) * w * slope) / 2 : y
      if (!s.hits) cy = Math.max(cy, 325)
      s.pad = {
        x: clamp(cx, w / 2 - 10, W - w / 2 + 10),
        y: s.cam + clamp(cy, 22, H - 16),
        w,
        slope,
        life: 2.05,
      }
      s.phase = 'play'
    }
    function step() {
      if (s.phase !== 'play') return
      s.time += dt
      s.rocket = Math.max(0, s.rocket - dt)
      const ox = s.x,
        oy = s.y
      s.vy += 1470 * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      if (s.x < R || s.x > W - R) {
        s.x = clamp(s.x, R, W - R)
        s.vx *= -1
        emit('wall')
      }
      const p = s.pad
      if (p) {
        p.life -= dt
        const before = oy + R - p.y - (ox - p.x) * p.slope
        const after = s.y + R - p.y - (s.x - p.x) * p.slope
        const u = (s.x - p.x) / (p.w / 2)
        if (
          s.vy > 0 &&
          before <= 7 &&
          after >= 0 &&
          Math.abs(u) <= 1 + 10 / p.w
        ) {
          const perfect = Math.abs(u) <= 0.32
          s.hits++
          s.combo = perfect ? s.combo + 1 : 0
          const rocket = perfect && s.combo % 3 === 0
          s.y -= after
          s.vy = rocket ? -1560 : perfect ? -1130 : -1000
          s.vx = clamp(
            s.vx * 0.3 + p.slope * 590 + u * 150 + (s.hits === 1 ? 82 : 0),
            -450,
            450,
          )
          // A little drift prevents endless vertical tapping in one spot.
          if (Math.abs(s.vx) < 54) s.vx = s.x > W / 2 ? -75 : 75
          s.rocket = rocket ? 1 : 0
          s.pad = null
          emit('bounce', { perfect, rocket, p })
        } else if (p.life <= 0) s.pad = null
      }
      s.top = Math.min(s.top, s.y)
      s.cam = Math.min(s.cam, s.y - 238)
      for (let i = s.items.length - 1; i >= 0; i--) {
        const a = s.items[i]
        if (Math.hypot(s.x - a.x, s.y - a.y) < (s.rocket ? 200 : 38)) {
          s.items.splice(i, 1)
          s.stars++
          emit('star', a)
        }
      }
      populate()
      if (s.y > s.cam + H + R) {
        s.phase = 'over'
        emit('over')
      }
    }
    return { s, step, pad, score }
  }
  return { W, H, R, dt, create }
})()
if (typeof module !== 'undefined') module.exports = Ink
