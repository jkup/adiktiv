// One fixed-step simulation drives both real shots and their aiming guides.
const Hunt = (() => {
  const W = 430,
    H = 640,
    speed = 690,
    stepLength = speed / 120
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
  const perks = {
    range: {
      name: 'Jet fins',
      description:
        'Add a little over a quarter of the tank height to every shot.',
      cap: 3,
    },
    shield: {
      name: 'Bubble shield',
      description: 'Break through one extra mine per shot.',
      cap: 1,
    },
    bite: {
      name: 'Vacuum mouth',
      description: 'Catch fish even when you narrowly miss them.',
      cap: 2,
    },
    sight: {
      name: 'Sonar',
      description:
        'See farther around banks and through portals before you shoot.',
      cap: 3,
    },
    ammo: {
      name: 'Second wind',
      description: 'Get two extra shots on the next reef.',
    },
    bank: {
      name: 'Bank roll',
      description:
        'Each bounce adds 100 points to every later bite in that shot.',
    },
    feast: {
      name: 'Sunken gold',
      description: 'Bank 1,500 points immediately.',
    },
    surge: {
      name: 'Feeding frenzy',
      description: 'Every bite adds roughly one fish length to your shot.',
      cap: 2,
    },
  }
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
  const radius = (k) => 17 + 2 * k
  const count = (s, id) => s.perks.reduce((n, key) => n + (key === id), 0)
  const noop = () => {}
  function rng(key) {
    let z = 2166136261
    for (const c of String(key)) z = Math.imul(z ^ c.charCodeAt(0), 16777619)
    return () => {
      z = (Math.imul(z, 1664525) + 1013904223) >>> 0
      return z / 4294967296
    }
  }
  function draft(s) {
    const rand = rng(s.seed + ':draft:' + s.level)
    const pool = Object.keys(perks).filter(
      (id) => count(s, id) < (perks[id].cap || Infinity),
    )
    s.choices = []
    // Offer at least one lasting change while any remain.
    const durable = pool.filter((id) => perks[id].cap)
    if (durable.length) {
      const id = durable[Math.floor(rand() * durable.length)]
      s.choices.push(id)
      pool.splice(pool.indexOf(id), 1)
    }
    while (s.choices.length < 3)
      s.choices.push(...pool.splice(Math.floor(rand() * pool.length), 1))
  }
  function fish(k, x, y, crown = false) {
    return { k, x, y, r: radius(k), crown }
  }
  function opening(s) {
    s.player = { x: 215, y: 555, k: 0, r: radius(0) + 4 }
    // A straight opening teaches growth and turns the larger fish ahead into food.
    s.fish = [
      fish(0, 215, 465),
      fish(0, 215, 388),
      fish(0, 215, 310),
      fish(1, 215, 220),
      fish(1, 215, 116, true),
      fish(0, 72, 125),
      fish(2, 113, 203),
      fish(0, 66, 304),
      fish(1, 119, 393),
      fish(0, 58, 488),
      fish(2, 120, 551),
      fish(0, 336, 82),
      fish(2, 365, 182),
      fish(0, 308, 268),
      fish(1, 370, 357),
      fish(1, 317, 451, true),
      fish(0, 367, 554),
    ]
    s.mines = []
  }
  // A straight shot eats the first crown, then overshoots the horizontal
  // school. The junction remains a useful rewind point with any first perk.
  function rewindReef(s) {
    const k = s.player.k
    s.player = { x: 112, y: 555, k, r: radius(k) + 4 }
    s.fish = [
      fish(0, 112, 470),
      fish(k, 112, 390, true),
      fish(0, 112, 310),
      fish(k, 195, 310),
      fish(0, 270, 310),
      fish(k, 350, 310, true),
      fish(0, 48, 184),
      fish(k, 214, 102),
      fish(0, 344, 184),
      fish(k, 265, 493),
      fish(Math.min(k + 2, 9), 320, 572),
      fish(Math.min(k + 2, 9), 255, 210),
    ]
    s.mines = [{ x: 112, y: 106, r: 19 }]
  }
  function populate(s, attempt) {
    const rand = rng(s.seed + ':reef:' + s.level + ':' + attempt)
    const { level } = s,
      k = s.player.k
    const low = () => Math.floor(rand() * (k + 1))
    const harder = () => Math.min(9, k + 1 + Math.floor(rand() * 2))
    const p = {
      x: 90 + 250 * rand(),
      y: 530 + 50 * rand(),
      k,
      r: radius(k) + 4,
    }
    s.player = p
    s.fish = []
    s.mines = []
    const placed = [p]
    function fits(a, gap = 13) {
      // The first portal pair gets a guaranteed clear approach and exit.
      if (level === 3 && s.portals.length) {
        const [entry, exit] = s.portals
        const pad = p.r + a.r + 5
        if (Math.abs(a.x - entry.x) < pad && a.y >= entry.y - pad) return false
        if (Math.abs(a.x - exit.x) < pad && a.y <= exit.y + pad) return false
      }
      return (
        a.x >= a.r + 10 &&
        a.x <= W - a.r - 10 &&
        a.y >= a.r + 25 &&
        a.y <= H - a.r - 10 &&
        placed.every(
          (b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 > (a.r + b.r + gap) ** 2,
        )
      )
    }
    function put(a, list) {
      for (let i = 0; i < 160; i++) {
        a.x = 45 + rand() * (W - 90)
        a.y = 62 + rand() * (H - 110)
        if (fits(a, a.crown ? 34 : 12)) {
          placed.push(a)
          list.push(a)
          return true
        }
      }
      return false
    }
    s.portals = []
    s.exit = -1
    const lane = (f) => {
      s.fish.push(f)
      placed.push(f)
    }
    if (level % 3 === 0) {
      // The approach points through the exit at a crown. Later random
      // placements can complicate the return journey.
      const mirror = rand() < 0.5
      const side = (x) => (mirror ? W - x : x)
      p.x = side(98 + rand() * 32)
      const gate = { x: p.x, y: 300 + rand() * 34, r: 28 }
      const exit = { x: side(290 + rand() * 38), y: 250 + rand() * 28, r: 28 }
      s.portals = [gate, exit]
      placed.push(gate, exit)
      lane(fish(low(), p.x, (p.y + gate.y) / 2))
      lane(fish(k, exit.x, 94, true))
    } else if (level > 2 && rand() < 0.5) {
      // Follow a reflected line to find a bank shot through a school.
      const mirror = rand() < 0.5
      const side = (x) => (mirror ? W - x : x)
      p.x = side(235 + rand() * 55)
      const wall = p.r
      const target = 135 + rand() * 90
      for (let i = 1; i <= 4; i++) {
        const raw = side(p.x) + ((2 * wall - target - side(p.x)) * i) / 4
        const x = side(Math.max(53, wall + Math.abs(raw - wall)))
        lane(fish(i === 4 ? k : low(), x, p.y - ((p.y - 88) * i) / 4, i === 4))
      }
    } else {
      const targetX = 55 + rand() * 320
      for (let i = 1; i <= 4; i++) {
        lane(
          fish(
            i === 4 ? k : low(),
            p.x + ((targetX - p.x) * i) / 4 + rand() * 24 - 12,
            p.y - ((p.y - 95) * i) / 4,
            i === 4,
          ),
        )
      }
    }
    const goals = level < 3 ? 2 : level < 7 ? 3 : 4
    for (let i = 1; i < goals; i++) {
      const gate = i === goals - 1 && level >= 3 ? (level >= 6 ? 2 : 1) : 0
      put(fish(Math.min(9, k + gate), 0, 0, true), s.fish)
    }
    for (let i = 0; i < Math.min(7, 1 + Math.floor((level - 2) / 2)); i++) {
      const m = { r: 19 }
      if (put(m, s.mines) && Math.hypot(m.x - p.x, m.y - p.y) < 100) {
        s.mines.pop()
        placed.pop()
      }
    }
    for (let i = 0; i < 5; i++) put(fish(low()), s.fish)
    for (let i = 0; i < Math.min(6, 2 + Math.floor(level / 2)); i++)
      put(fish(harder()), s.fish)
    for (let i = 0; i < 6; i++) put(fish(low()), s.fish)
  }
  function begin(s, angle, turn) {
    if (turn) {
      s.turn = false
      s.distance += 300
      s.range += 300
    } else {
      s.shots--
      s.combo = 0
      s.banks = 0
      s.shield = count(s, 'shield')
      s.range = s.distance = 850 + 180 * count(s, 'range')
    }
    s.phase = 'moving'
    s.dx = Math.cos(angle)
    s.dy = Math.sin(angle)
  }
  function stop(s, emit) {
    s.distance = 0
    s.phase = s.shots ? 'aim' : 'over'
    emit(s.shots ? 'stop' : 'over', {})
  }
  function eat(s, i, emit) {
    const f = s.fish.splice(i, 1)[0],
      p = s.player
    s.combo++
    s.bestCombo = Math.max(s.bestCombo, s.combo)
    const points =
      (25 * (f.k + 1) + (f.crown ? 200 : 0)) * s.combo + s.banks * s.bankBonus
    s.score += points
    s.distance += s.surge
    s.range += s.surge
    emit('eat', { ...f, points, combo: s.combo })
    if (p.k < 9 && ++s.growth === 3) {
      s.growth = 0
      p.k++
      p.r = radius(p.k) + 4
      p.x = clamp(p.x, p.r, W - p.r)
      p.y = clamp(p.y, p.r, H - p.r)
      const bonus = p.k === 9 ? 2500 : 0
      s.score += bonus
      emit('grow', { x: p.x, y: p.y, k: p.k, bonus })
    }
    if (f.crown && !s.fish.some((a) => a.crown)) {
      const bonus = s.shots * 250
      s.score += bonus
      s.phase = 'pick'
      s.distance = 0
      draft(s)
      emit('clear', { bonus })
    }
  }
  function advance(s, emit) {
    const p = s.player,
      m = Math.min(stepLength, s.distance)
    p.x += m * s.dx
    p.y += m * s.dy
    s.distance -= m
    let bounced = false
    if (p.x < p.r || p.x > W - p.r) {
      p.x = clamp(p.x, p.r, W - p.r)
      s.dx *= -1
      bounced = true
    }
    if (p.y < p.r || p.y > H - p.r) {
      p.y = clamp(p.y, p.r, H - p.r)
      s.dy *= -1
      bounced = true
    }
    for (let i = 0; i < s.portals.length; i++) {
      const gate = s.portals[i]
      const inside = (p.x - gate.x) ** 2 + (p.y - gate.y) ** 2 <= gate.r ** 2
      if (s.exit === i) {
        if (!inside) s.exit = -1
        continue
      }
      if (!inside) continue
      s.exit = 1 - i
      const exit = s.portals[s.exit]
      p.x = exit.x
      p.y = exit.y
      emit('portal', { x: gate.x, y: gate.y, toX: p.x, toY: p.y })
      break
    }
    for (let i = s.mines.length - 1; i >= 0; i--) {
      const a = s.mines[i]
      if ((p.x - a.x) ** 2 + (p.y - a.y) ** 2 > (p.r + a.r) ** 2) continue
      s.mines.splice(i, 1)
      const blocked = s.shield > 0
      if (blocked) s.shield--
      emit('mine', { ...a, blocked })
      if (!blocked) {
        stop(s, emit)
        return
      }
    }
    for (let i = s.fish.length - 1; i >= 0; i--) {
      const f = s.fish[i],
        dx = p.x - f.x,
        dy = p.y - f.y,
        edible = p.k >= f.k
      const r = p.r + f.r + (edible ? s.bite : 0)
      if (dx * dx + dy * dy > r * r) continue
      if (edible) {
        eat(s, i, emit)
        if (s.phase !== 'moving') return
      } else {
        const d = Math.hypot(dx, dy),
          nx = d ? dx / d : 1,
          ny = d ? dy / d : 0,
          dot = s.dx * nx + s.dy * ny
        p.x = clamp(f.x + nx * r, p.r, W - p.r)
        p.y = clamp(f.y + ny * r, p.r, H - p.r)
        if (dot < 0) {
          s.dx -= 2 * dot * nx
          s.dy -= 2 * dot * ny
          bounced = true
        }
      }
    }
    if (bounced) {
      s.banks++
      emit('bank', { x: p.x, y: p.y })
    }
    if (s.distance <= 0) stop(s, emit)
  }
  // Fish and mines are immutable. Copies only need independent arrays and a swimmer.
  function copy(s) {
    return {
      ...s,
      player: { ...s.player },
      fish: s.fish.slice(),
      mines: s.mines.slice(),
    }
  }
  // Reject layouts unless an actual sequence of legal shots can clear them.
  // The scout cannot use the redirect, so the player has an extra escape.
  function solvable(initial) {
    let s = initial
    while (s.shots) {
      let best = null,
        value = -Infinity
      const angles = s.fish.map((f) =>
        Math.atan2(f.y - s.player.y, f.x - s.player.x),
      )
      for (let i = 0; i < 24; i++) angles.push((i * Math.PI) / 12)
      for (const angle of angles) {
        const t = copy(s)
        begin(t, angle, false)
        while (t.phase === 'moving') advance(t, noop)
        if (t.phase === 'pick') return true
        const crowns = t.fish.reduce((n, f) => n + Number(f.crown), 0)
        const rank = -1000 * crowns - 10 * t.fish.length - t.mines.length
        if (rank > value) {
          best = t
          value = rank
        }
      }
      s = best
    }
    return false
  }
  function setup(s) {
    if (s.whaleReef) {
      s.player.k = 0
      s.growth = 0
    }
    s.whaleReef = s.player.k === 9
    s.phase = 'aim'
    s.choices = []
    s.combo = 0
    s.banks = 0
    s.distance = 0
    s.turn = true
    s.shield = count(s, 'shield')
    s.sight = 240 + 180 * count(s, 'sight')
    s.bite = 9 * count(s, 'bite')
    s.bankBonus = 100 * count(s, 'bank')
    s.surge = 55 * count(s, 'surge')
    s.range = 850 + 180 * count(s, 'range')
    s.shots = s.shotsMax =
      (s.level === 1 ? 5 : s.level < 4 ? 4 : s.level < 10 ? 3 : 2) +
      (s.perks[s.perks.length - 1] === 'ammo' ? 2 : 0)
    s.portals = []
    s.exit = -1
    if (s.guided && s.level === 1) opening(s)
    else if (s.guided && s.level === 2) rewindReef(s)
    else {
      // Limit generation cost even on low-power phones. The rescue layout has
      // a clear straight shot through all targets.
      let found = false
      for (let attempt = 0; attempt < 12 && !found; attempt++) {
        populate(s, attempt)
        found =
          s.fish.filter((f) => f.crown).length ===
            (s.level < 3 ? 2 : s.level < 7 ? 3 : 4) && solvable(s)
      }
      if (!found) {
        const k = s.player.k
        s.player = { x: 215, y: 555, k, r: radius(k) + 4 }
        s.fish = []
        s.mines = []
        s.portals =
          s.level % 3 === 0
            ? [
                { x: 75, y: 310, r: 28 },
                { x: 355, y: 310, r: 28 },
              ]
            : []
        for (let i = 0; i < 4; i++) {
          s.fish.push(fish(k, 215, 115 + i * 110, true))
          if (!s.portals.length || i === 0 || i === 3)
            for (const x of [70, 360])
              s.fish.push(fish(Math.max(0, k - i), x, 145 + i * 112))
        }
      }
    }
    s.crowns = s.fish.filter((f) => f.crown).length
  }
  function create(seed, emit = noop, savedState, daily = false, guided = true) {
    const s = savedState || {
      seed,
      daily,
      guided: guided && !daily,
      level: 1,
      score: 0,
      perks: [],
      player: { k: 0 },
      growth: 0,
      bestCombo: 0,
    }
    // Old free dives always used the fixed first reef and random second reef.
    if (s.guided === undefined) s.guided = !s.daily && s.level === 1
    if (!savedState) setup(s)
    if (!s.portals) {
      s.portals = []
      s.exit = -1
    }
    function launch(angle) {
      if (s.phase !== 'aim' || !Number.isFinite(angle)) return false
      begin(s, angle, false)
      return true
    }
    function redirect(angle) {
      if (s.phase !== 'moving' || !s.turn || !Number.isFinite(angle))
        return false
      begin(s, angle, true)
      emit('turn', { x: s.player.x, y: s.player.y })
      return true
    }
    function step() {
      if (s.phase === 'moving') advance(s, emit)
    }
    function choose(id) {
      if (s.phase !== 'pick' || !s.choices.includes(id)) return false
      s.perks.push(id)
      if (id === 'feast') s.score += 1500
      s.level++
      setup(s)
      emit('level', {})
      return true
    }
    function preview(angle) {
      if (
        !Number.isFinite(angle) ||
        (s.phase !== 'aim' && !(s.phase === 'moving' && s.turn))
      )
        return []
      const t = copy(s),
        out = [{ x: t.player.x, y: t.player.y }]
      begin(t, angle, s.phase === 'moving')
      for (let n = 0; n < s.sight && t.phase === 'moving'; n += stepLength) {
        let jump = false
        const meals = []
        advance(t, (type, e) => {
          if (type === 'eat') meals.push({ x: e.x, y: e.y })
          if (type === 'portal') jump = true
        })
        const point = { x: t.player.x, y: t.player.y }
        if (jump) point.jump = true
        if (meals.length) point.meals = meals
        out.push(point)
      }
      return out
    }
    return { s, launch, redirect, step, choose, preview }
  }
  // A target is a comparison only. Never import it into a save or high score.
  function challenge(search, today) {
    const params = new URLSearchParams(search)
    const day = params.get('daily') === 'today' ? today : params.get('daily')
    const raw = params.get('beat')
    const beat = /^\d+$/.test(raw) && Number.isSafeInteger(+raw) ? +raw : 0
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(day) &&
      day <= today &&
      Number.isFinite(Date.parse(day)) &&
      new Date(day).toISOString().startsWith(day)
    )
      return {
        mode: day,
        seed: Number(day.replaceAll('-', '')),
        guided: false,
        beat,
      }
    const seed = Number(params.get('dive'))
    if (!Number.isSafeInteger(seed) || seed < 1 || seed > 2147483646)
      return null
    const guided = params.get('lessons') === '1'
    return { mode: 'shared.' + seed + '.' + Number(guided), seed, guided, beat }
  }
  function challengeQuery(s, mode) {
    const layout = s.daily
      ? '?daily=' + mode
      : '?dive=' + s.seed + (s.guided ? '&lessons=1' : '')
    return layout + (s.score > 0 ? '&beat=' + s.score : '')
  }
  return { W, H, names, perks, create, challenge, challengeQuery }
})()
if (typeof module !== 'undefined') module.exports = Hunt
