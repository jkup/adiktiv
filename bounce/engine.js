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
      hoop: null,
      tricks: 0,
      trickPoints: 0,
      streak: 0,
      bestStreak: 0,
      banks: 0,
      rockets: 0,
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
      return Math.floor((245 - s.top) / 10) + s.stars * 5 + s.trickPoints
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
    // Place the next hoop off the natural landing line. A player who
    // catches at a comfortable height can reach it with a single tilt.
    function offerHoop() {
      if (s.hoop) s.streak = 0
      const projected = s.x + s.vx * 0.46
      const landing =
        projected < R
          ? 2 * R - projected
          : projected > W - R
            ? 2 * (W - R) - projected
            : projected
      const gap = 100 + Math.min(44, s.tricks * 5)
      const side = landing < W / 2 ? 1 : -1
      s.hoop = {
        x: clamp(landing + side * gap, 48, W - 48),
        y: s.y - 108,
      }
    }
    function throughHoop(b) {
      return (
        b.hoop && b.vy < 0 && Math.hypot(b.x - b.hoop.x, b.y - b.hoop.y) <= 40
      )
    }
    function trickValue(b) {
      return (
        (60 + (b.tilted ? 40 : 0) + (b.banked ? 60 : 0)) *
        Math.min(3, b.streak + 1)
      )
    }
    // The dotted aiming guide runs the same collisions as the real shot.
    function preview() {
      const result = { dots: [], points: 0, banked: false }
      if (!s.pad) return result
      const b = { ...s, pad: { ...s.pad } }
      // A hoop seen on the way up will be replaced at the apex before this pad hits.
      if (s.vy < 0) b.hoop = null
      let risingFrames = 0
      for (let i = 0; i < 280; i++) {
        move(b, false)
        if (b.hits === s.hits) {
          if (!b.pad || b.y > s.cam + H + R) break
          continue
        }
        if (b.vy >= 0 || b.y < s.cam) break
        // Check every tick, even between dots. Lock in the first hit so
        // bouncing off a wall after the hoop never counts as a bank shot.
        if (!result.points && throughHoop(b)) {
          result.points = trickValue(b)
          result.banked = b.banked
        }
        if (risingFrames++ % 4 === 0) result.dots.push({ x: b.x, y: b.y })
      }
      return result
    }
    function move(b, live) {
      const ox = b.x,
        oy = b.y
      b.vy += 1470 * dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      if (b.x < R || b.x > W - R) {
        b.x = clamp(b.x, R, W - R)
        b.vx *= -1
        b.banked = true
        if (live) emit('wall')
      }
      const p = b.pad
      if (p) {
        p.life -= dt
        const before = oy + R - p.y - (ox - p.x) * p.slope
        const after = b.y + R - p.y - (b.x - p.x) * p.slope
        const u = (b.x - p.x) / (p.w / 2)
        if (
          b.vy > 0 &&
          before <= 7 &&
          after >= 0 &&
          Math.abs(u) <= 1 + 10 / p.w
        ) {
          const perfect = Math.abs(u) <= 0.32
          b.hits++
          b.combo = perfect ? b.combo + 1 : 0
          const rocket = perfect && b.combo % 3 === 0
          b.y -= after
          b.vy = rocket ? -1560 : perfect ? -1130 : -1000
          b.vx = clamp(
            b.vx * 0.3 + p.slope * 590 + u * 150 + (b.hits === 1 ? 82 : 0),
            -450,
            450,
          )
          // A little drift prevents endless vertical tapping in one spot.
          if (Math.abs(b.vx) < 54) b.vx = b.x > W / 2 ? -75 : 75
          b.rocket = rocket ? 1 : 0
          b.pad = null
          b.banked = false
          b.tilted = Math.abs(p.slope) >= 0.12
          if (live) {
            if (rocket) b.rockets++
            emit('bounce', { perfect, rocket, p })
          }
        } else if (p.life <= 0) b.pad = null
      }
    }
    function step() {
      if (s.phase !== 'play') return
      s.time += dt
      s.rocket = Math.max(0, s.rocket - dt)
      const rising = s.vy < 0
      move(s, true)
      if (rising && s.vy >= 0) offerHoop()
      const hoop = s.hoop
      // Rockets attract stars, but a hoop always requires an actual hit.
      if (throughHoop(s)) {
        const points = trickValue(s)
        s.hoop = null
        s.tricks++
        s.streak++
        s.bestStreak = Math.max(s.bestStreak, s.streak)
        if (s.banked) s.banks++
        s.trickPoints += points
        emit('trick', { ...hoop, points, banked: s.banked, tilted: s.tilted })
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
    return { s, step, pad, score, preview }
  }
  return { W, H, R, dt, create }
})()
if (typeof module !== 'undefined') module.exports = Ink
