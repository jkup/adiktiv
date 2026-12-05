// The sound and visual envelopes share event timing, but never drive physics.
const Juice = (() => {
  const tau = Math.PI * 2,
    ink = '#102341',
    gold = '#ffdb49'
  const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(n, hi))
  let audio,
    bus,
    muted = false,
    melodyTime = 0
  let age = 0,
    wake = [],
    sparks = [],
    labels = [],
    combo = 0

  let skin = 'foam',
    segment = 0
  function trail(id) {
    const next = ['sun', 'aurora', 'void', 'prism'].includes(id) ? id : 'foam'
    if (next !== skin) wake = []
    skin = next
  }
  function unlock() {
    if (muted) return
    try {
      if (!audio) {
        const AC = window.AudioContext || window.webkitAudioContext
        if (!AC) return
        audio = new AC()
        bus = audio.createGain()
        bus.connect(audio.createDynamicsCompressor()).connect(audio.destination)
      }
      if (audio.state === 'suspended') audio.resume().catch(() => {})
    } catch {
      /* Silent play still works if the browser disallows audio. */
    }
  }
  function mute(value) {
    muted = value
    if (bus) bus.gain.setTargetAtTime(value ? 0 : 1, audio.currentTime, 0.012)
  }
  // A quick pitch scoop gives each note a liquid attack. The longer second
  // voice hangs in the water so rapid catches build a chord.
  function voice(from, to, duration, volume, delay = 0, wave = 'sine') {
    if (muted || !bus) return
    const osc = audio.createOscillator(),
      gain = audio.createGain()
    const t = audio.currentTime + delay
    osc.type = wave
    osc.frequency.setValueAtTime(from, t)
    osc.frequency.exponentialRampToValueAtTime(
      to,
      t + Math.min(0.065, duration * 0.6),
    )
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.007)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(gain).connect(bus)
    osc.start(t)
    osc.stop(t + duration + 0.01)
  }
  const hz = (n) => 293.66 * 2 ** (n / 12)
  function chime(notes, interval, delay = 0) {
    notes.forEach((n, i) => {
      const f = hz(n),
        t = delay + i * interval
      voice(f * 0.98, f, 0.41, 0.095, t)
      voice(f * 2, f * 2.004, 0.17, 0.03, t)
    })
  }
  function sound(type, e) {
    if (!audio || muted) return
    switch (type) {
      case 'launch':
        melodyTime = 0
        voice(95, 430, 0.24, 0.14)
        voice(170, 80, 0.15, 0.14)
        break
      case 'portal':
        voice(640, 110, 0.16, 0.12)
        voice(180, 980, 0.24, 0.14, 0.065)
        chime([19, 24], 0.05, 0.13)
        break
      case 'bank':
        voice(410, 160, 0.1, 0.09)
        voice(880, 790, 0.07, 0.024)
        break
      case 'eat': {
        const i = Math.max(0, e.combo - 1)
        const n = [0, 4, 7, 9, 12, 16, 19, 21, 24, 21, 19, 16][i % 12]
        const f = hz(n)
        // Separate adjacent catches even if one simulation tick awards both.
        const wait = clamp(melodyTime - audio.currentTime, 0, 0.18)
        melodyTime = audio.currentTime + wait + 0.073
        voice(f * 0.52, f, 0.24, 0.17, wait)
        voice(f * 2.01, f * 2, 0.34, 0.045, wait + 0.025)
        voice(136, 63, 0.14, 0.14, wait)
        if (e.crown) chime([19, 24, 28], 0.055, wait + 0.07)
        break
      }
      case 'grow':
        voice(73, 147, 0.44, 0.15, 0, 'triangle')
        chime([0, 7, 12], 0.065, 0.08)
        break
      case 'turn':
        voice(146, 584, 0.22, 0.14)
        voice(220, 880, 0.2, 0.09, 0.035)
        break
      case 'mine':
        if (e.blocked) {
          chime([7, 12], 0.05)
          break
        }
        voice(180, 39, 0.44, 0.2, 0, 'triangle')
        voice(255, 48, 0.29, 0.12)
        break
      case 'clear':
        chime([4, 7, 12, 16, 19, 24], 0.087, 0.12)
        voice(hz(-12), hz(-12), 0.9, 0.14, 0.45)
        break
      case 'over':
        chime([7, 4, 2, -5], 0.15, 0.12)
        break
      case 'level':
        chime([0, 7, 16], 0.08)
    }
  }

  function oval(c, x, y, rx, ry, fill, stroke, width = 1) {
    c.beginPath()
    c.ellipse(x, y, rx, ry, 0, 0, tau)
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = width
      c.stroke()
    }
  }
  function star(c, x, y, r, color) {
    c.beginPath()
    c.moveTo(x, y - r)
    c.quadraticCurveTo(x + r * 0.12, y - r * 0.12, x + r * 0.8, y)
    c.quadraticCurveTo(x + r * 0.12, y + r * 0.12, x, y + r)
    c.quadraticCurveTo(x - r * 0.12, y + r * 0.12, x - r * 0.8, y)
    c.quadraticCurveTo(x - r * 0.12, y - r * 0.12, x, y - r)
    c.fillStyle = color
    c.fill()
  }
  function crown(c, x, y, size, t = 0) {
    c.save()
    c.translate(x, y)
    c.scale(size / 100, size / 100)
    c.lineJoin = 'round'
    c.beginPath()
    c.moveTo(-35, 31)
    c.lineTo(-46, -19)
    c.lineTo(-20, -2)
    c.lineTo(0, -34)
    c.lineTo(20, -2)
    c.lineTo(46, -19)
    c.lineTo(35, 31)
    c.closePath()
    c.strokeStyle = '#452944'
    c.lineWidth = 12
    c.stroke()
    c.fillStyle = gold
    c.fill()
    c.fillStyle = '#ff992c'
    c.fillRect(-34, 17, 68, 12)
    c.fillStyle = '#fffbc0'
    c.fillRect(-34, 13, 68, 5)
    for (const dx of [-43, 0, 43])
      oval(c, dx, dx ? -20 : -33, 6, 6, '#fff596', '#452944', 4)
    oval(c, 0, 2, 7, 9, '#ff5462', '#9b4527', 3)
    star(c, 24, -7, 11 + 6 * Math.sin(t * 4), '#fff')
    c.restore()
  }
  function mine(c, x, y, r, t = 0) {
    c.save()
    c.translate(x, y)
    c.scale(r / 50, r / 50)
    c.lineJoin = c.lineCap = 'round'
    const pulse = 0.5 + 0.5 * Math.cos(t * 4)
    oval(c, 0, 0, 51, 51, 'rgba(255,64,87,' + (0.08 + 0.12 * pulse) + ')')
    c.save()
    c.rotate(0.08 * Math.sin(t * 2))
    c.beginPath()
    for (let i = 0; i < 20; i++) {
      const a = (i * tau) / 20 - Math.PI / 2,
        d = i % 2 ? 31 : 48
      c.lineTo(d * Math.cos(a), d * Math.sin(a))
    }
    c.closePath()
    c.strokeStyle = ink
    c.lineWidth = 6
    c.stroke()
    c.fillStyle = '#ff455c'
    c.fill()
    c.restore()
    oval(c, 0, 0, 32, 32, '#8e2444', ink, 3)
    oval(c, 0, -3, 29, 25, '#432443')
    oval(c, -11, -21, 6, 3, '#865472')
    for (const dir of [-1, 1]) {
      c.save()
      c.scale(dir, 1)
      c.rotate(-0.45)
      oval(c, 12, 2, 8, 5, pulse > 0.48 ? '#fff1bd' : '#ffbe67')
      c.restore()
    }
    c.beginPath()
    c.moveTo(-11, 14)
    c.lineTo(-7, 9)
    c.lineTo(-3, 14)
    c.lineTo(1, 9)
    c.lineTo(5, 14)
    c.lineTo(9, 9)
    c.lineTo(12, 14)
    c.strokeStyle = '#ff6c78'
    c.lineWidth = 3
    c.stroke()
    c.restore()
  }
  function reset() {
    wake = []
    sparks = []
    labels = []
    age = 0
    combo = 0
    melodyTime = 0
  }
  function burst(x, y, color, count, radius) {
    sparks.push({ x, y, color, kind: 'ring', radius, start: age, life: 0.32 })
    for (let i = 0; i < count; i++) {
      const angle = ((i + Math.random()) * tau) / count
      const d = radius * (0.45 + Math.random() * 0.95)
      sparks.push({
        x,
        y,
        dx: d * Math.cos(angle),
        dy: d * Math.sin(angle),
        color: i % 3 === 0 ? '#fffde2' : color,
        kind: ['star', 'bubble', 'dash'][i % 3],
        radius: 2 + Math.random() * 6,
        start: age,
        life: 0.3 + Math.random() * 0.48,
      })
    }
  }
  function label(x, y, text, color, size, life = 0.78) {
    const pad = Math.min(190, text.length * size * 0.35 + 8)
    x = clamp(x, pad, 430 - pad)
    y = clamp(y, 82, 606)
    for (const l of labels.slice().reverse()) {
      if (Math.abs(l.x - x) < 95 && Math.abs(l.y - y) < size + 10)
        y = y > 135 ? y - size - 20 : y + size + 20
    }
    labels.push({
      x,
      y: clamp(y, 54, 610),
      text,
      color,
      size,
      life,
      start: age,
    })
  }
  function event(type, e = {}) {
    sound(type, e)
    const { x, y } = e
    switch (type) {
      case 'launch':
        wake = []
        combo = 0
        break
      case 'eat': {
        combo = e.combo
        const color = e.crown ? gold : Art.colors[e.k]
        burst(x, y, color, e.crown ? 26 : 13, e.crown ? 72 : 45)
        label(
          x,
          y - 26,
          '+' + e.points.toLocaleString(),
          e.crown ? gold : '#fffdd8',
          Math.min(32, 21 + combo),
        )
        break
      }
      case 'portal':
        segment++
        burst(x, y, '#bf8aff', 16, 48)
        burst(e.toX, e.toY, '#60ffff', 18, 64)
        break
      case 'bank':
        burst(x, y, '#8bffff', 7, 28)
        break
      case 'grow':
        burst(x, y, '#89ffbf', 25, 85)
        if (e.bonus) {
          burst(x, y, gold, 44, 150)
          label(x, y + 38, 'WHALE! +' + e.bonus, gold, 32, 1.3)
        } else label(x, y + 38, 'GROW!', '#89ffbf', 32, 0.96)
        break
      case 'turn':
        burst(x, y, '#65fff9', 20, 72)
        break
      case 'mine':
        if (e.blocked) {
          burst(x, y, '#65fff9', 22, 76)
          label(x, y - 20, 'BLOCKED!', '#65fff9', 27)
          break
        }
        burst(x, y, '#ff5368', 22, 76)
        label(x, y - 20, 'OUCH!', '#ff8290', 29)
        break
      case 'clear':
        for (let i = 0; i < 6; i++)
          burst(
            i % 2 ? 415 : 15,
            110 + i * 82,
            [gold, '#86fff1', '#ff9bc7'][i % 3],
            22,
            125,
          )
        break
      case 'level':
        reset()
    }
  }
  const spectrum = [
    '#ff4777',
    '#ff923d',
    '#fff160',
    '#5cfab1',
    '#64ceff',
    '#9b73ff',
  ]
  // Resample by distance so the ribbon remains continuous on slow displays.
  // Each portal starts a separate strand. The incoming strand fades in place.
  function sampleWake({ x, y, r, k }) {
    const p = wake[wake.length - 1],
      color = combo >= 4 ? gold : Art.colors[k]
    if (!p || p.segment !== segment) {
      wake.push({ x, y, r, color, start: age, segment, index: 0, nx: 0, ny: 0 })
      return
    }
    const dx = x - p.x,
      dy = y - p.y,
      d = Math.hypot(dx, dy)
    if (d < 4) return
    const steps = Math.ceil(d / 6)
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      wake.push({
        x: p.x + t * dx,
        y: p.y + t * dy,
        r,
        color,
        start: p.start + t * (age - p.start),
        segment,
        index: p.index + i,
        nx: -dy / d,
        ny: dx / d,
      })
    }
  }
  function stroke(c, p, q, offset, end, width, color, alpha) {
    c.globalAlpha = alpha
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(p.x + p.nx * offset, p.y + p.ny * offset)
    c.lineTo(q.x + q.nx * end, q.y + q.ny * end)
    c.stroke()
  }
  function drawWake(c, player, moving) {
    const life = skin === 'foam' ? 0.23 : 0.43
    wake = wake.filter((p) => age - p.start < life)
    if (moving && player) sampleWake(player)
    for (let i = 1; i < wake.length; i++) {
      const p = wake[i - 1],
        q = wake[i]
      if (p.segment !== q.segment) continue
      if (
        player &&
        Math.hypot(player.x - q.x, player.y - q.y) < player.r * 1.17
      )
        continue
      const f = 1 - (age - q.start) / life,
        w = (16 + Math.min(q.r, 34) * 0.38) * Math.sqrt(f)
      const phase = q.index * 1.79
      const d = w * Math.sin(phase) * 0.78
      const x = q.x + q.nx * d,
        y = q.y + q.ny * d
      if (skin === 'foam') {
        c.globalAlpha = 0.12 * f
        oval(c, q.x, q.y, q.r * f * 0.75, q.r * f * 0.75, q.color)
        if (q.index % 2) continue
        c.globalAlpha = 0.73 * f
        oval(c, x, y - 14 * (1 - f), 3 * f + 1, 3 * f + 1, null, '#d9ffff', 1.4)
      } else if (skin === 'sun') {
        stroke(c, p, q, 0, 0, w, '#ff9440', f * 0.21)
        stroke(c, p, q, 0, 0, w * 0.22, gold, f * 0.76)
        c.globalAlpha = Math.sqrt(f)
        if (q.index % 3 === 0)
          star(
            c,
            x,
            y,
            (8 + 5 * Math.cos(phase)) * Math.sqrt(f),
            q.index % 2 ? gold : '#fff9c9',
          )
        else oval(c, x, y, 1.6, 1.6, gold)
      } else if (skin === 'aurora') {
        const wave = (i, j) => w * 0.34 * Math.sin(i * 0.19 + age * 4 + j * 2.1)
        stroke(c, p, q, 0, 0, w, '#20ffd5', 0.16 * f)
        for (let j = 0; j < 3; j++)
          stroke(
            c,
            p,
            q,
            wave(p.index, j),
            wave(q.index, j),
            w * (0.3 - j * 0.09),
            ['#68f8ab', '#34eaff', '#e0b4ff'][j],
            0.81 * f,
          )
      } else if (skin === 'void') {
        stroke(c, p, q, 0, 0, w * 1.15, '#bb60ff', 0.32 * f)
        stroke(c, p, q, 0, 0, w * 0.85, '#2d145d', 0.89 * f)
        const orbit = (i) => w * 0.39 * Math.sin(i * 0.22 - age * 5)
        stroke(c, p, q, orbit(p.index), orbit(q.index), 2, '#f497ff', f)
        c.globalAlpha = Math.sqrt(f)
        if (q.index % 6 === 0) star(c, x, y, 7 * f, '#fff')
        else oval(c, x, y, 1.2, 1.2, q.index % 2 ? '#eeaaff' : '#bddeff')
      } else {
        const band = w / spectrum.length
        spectrum.forEach((color, j) => {
          const offset = (j - 2.5) * band
          stroke(c, p, q, offset, offset, band + 1, color, Math.sqrt(f) * 0.94)
        })
        if (q.index % 7 === 0) star(c, x, y, 7 * f, '#fff')
      }
    }
  }
  function draw(c, delta, player, moving, reduced) {
    age += Math.max(0, delta)
    c.save()
    c.lineJoin = c.lineCap = 'round'
    if (reduced) wake = []
    else drawWake(c, player, moving)
    sparks = sparks.filter((p) => age - p.start < p.life)
    if (!reduced)
      for (const p of sparks) {
        const u = (age - p.start) / p.life,
          f = 1 - (1 - u) ** 3
        c.globalAlpha = 1 - u * u
        if (p.kind === 'ring') {
          c.globalAlpha *= 0.7 * (1 - u)
          oval(
            c,
            p.x,
            p.y,
            p.radius * f,
            p.radius * f,
            null,
            p.color,
            4 * (1 - u) + 0.5,
          )
          continue
        }
        const x = p.x + p.dx * f,
          y = p.y + p.dy * f - 24 * u * u,
          r = p.radius * (1 - u)
        if (p.kind === 'bubble')
          oval(c, x, y, r, r, '#defcff22', '#d4ffff', 1.2)
        else if (p.kind === 'star') star(c, x, y, r * 1.7, p.color)
        else {
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x - p.dx * 0.18 * (1 - u), y - p.dy * 0.18 * (1 - u))
          c.strokeStyle = p.color
          c.lineWidth = Math.max(0.5, r * 0.58)
          c.stroke()
        }
      }
    labels = labels.filter((l) => age - l.start < l.life)
    for (const l of labels) {
      const u = (age - l.start) / l.life
      c.save()
      c.globalAlpha = clamp((1 - u) * 4)
      c.translate(l.x, l.y - (reduced ? 0 : 38 * u))
      if (!reduced) {
        const pop = 1 + 0.24 * Math.sin(u * 25) * Math.exp(-u * 10)
        c.scale(pop, pop)
        c.rotate(-0.055)
      }
      c.font = '1000 ' + l.size + 'px ui-rounded, system-ui, sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.strokeStyle = ink
      c.lineWidth = 6
      c.strokeText(l.text, 0, 2)
      c.strokeText(l.text, 0, 0)
      c.fillStyle = l.color
      c.fillText(l.text, 0, 0)
      c.restore()
    }
    c.restore()
  }
  return { unlock, mute, reset, event, draw, mine, crown, trail }
})()
