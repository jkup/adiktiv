'use strict'
const $ = (q) => document.querySelector(q),
  canvas = $('canvas'),
  c = canvas.getContext('2d')
const { W, H, step } = Flight,
  TAU = Math.PI * 2
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const requested = Number(new URL(location.href).searchParams.get('beat'))
const goal =
  Number.isSafeInteger(requested) && requested > 0 && requested < 1e9
    ? requested
    : 0
let best = 0,
  muted = false
try {
  best = Number(localStorage.getItem('slip.best')) || 0
  muted = localStorage.getItem('slip.mute') === '1'
} catch {}
let sim,
  s,
  paused = false,
  pointer = null,
  audio,
  trail = [],
  burst = null,
  flash = 0,
  until = 0,
  stamp = 0,
  acc = 0,
  keys = false,
  dirty = true
const meters = () => Math.floor(s.alt / 3)
function initAudio() {
  if (muted || !window.AudioContext) return
  if (!audio) audio = new AudioContext()
  if (audio.state === 'suspended') audio.resume()
}
function tone(a, b, len = 0.14) {
  if (muted || !audio) return
  const t = audio.currentTime,
    o = audio.createOscillator(),
    g = audio.createGain()
  o.frequency.setValueAtTime(a, t)
  o.frequency.exponentialRampToValueAtTime(b, t + len)
  g.gain.setValueAtTime(0.001, t)
  g.gain.exponentialRampToValueAtTime(0.085, t + 0.009)
  g.gain.exponentialRampToValueAtTime(0.001, t + len)
  o.connect(g)
  g.connect(audio.destination)
  o.start(t)
  o.stop(t + len)
}
function notice(text, duration) {
  $('#notice').textContent = text
  until = s.time + duration
}
function eventFX(type, shot) {
  if (type === 'perfect') {
    const pitch = Math.min(12, s.chain)
    tone(325 + pitch * 35, 990 + pitch * 50, 0.23)
    const milestone = s.chain === 3 || s.chain % 5 === 0
    if (milestone && !shot.gold) tone(494, 1480, 0.36)
    burst = shot.gold || milestone ? { x: s.x, y: s.y, gold: shot.gold } : null
    flash = 0.36
    if (shot.gold) tone(660, 1760, 0.42)
    notice(
      shot.gold
        ? 'Planet skip!'
        : s.chain > 1
          ? 'Perfect ×' + s.chain
          : 'Perfect!',
      0.62,
    )
    $('#notice').style.color = shot.gold ? '#ffdc62' : '#83ffda'
  }
  if (type === 'launch') tone(145, 470)
  if (type === 'catch') tone(530, 300, 0.09)
  if (type === 'bank') tone(160, 95, 0.06)
  if (type === 'over') {
    best = Math.max(best, meters())
    storeBest()
    tone(195, 38, 0.48)
    panel(false)
  }
}
function storeBest() {
  try {
    best = Math.max(best, Number(localStorage.getItem('slip.best')) || 0)
    localStorage.setItem('slip.best', best)
  } catch {}
}
window.addEventListener('pagehide', storeBest)
function reset() {
  sim = Flight.create(eventFX)
  s = sim.s
  trail = []
  burst = null
  flash = until = acc = 0
  paused = false
  pointer = null
  keys = false
  $('#panel').hidden = true
  $('#pause').hidden = false
  $('#notice').textContent = ''
}
function panel(pause) {
  paused = pause
  if (pause) sim.suspend()
  pointer = null
  keys = false
  $('#pause').hidden = true
  $('#panel').hidden = false
  $('#panel p').textContent = pause
    ? 'Paused'
    : !goal
      ? 'Caught by the tide'
      : meters() > goal
        ? 'Challenge beaten!'
        : goal + 1 - meters() + ' m short'
  $('#copy').hidden = pause || meters() === 0
  $('#copy').textContent =
    goal && meters() > goal ? 'Challenge back' : 'Challenge a friend'
  $('#link').hidden = true
  $('h2').textContent = meters() + ' m'
  $('#panel div').textContent =
    'Best ' +
    best +
    ' m · Best streak ' +
    s.bestChain +
    (s.skips ? ' · Skips ' + s.skips : '')
  $('#again').textContent = pause ? 'Resume' : 'Fly again'
  $('#again').focus({ preventScroll: true })
}
function again() {
  if (!paused) reset()
  else {
    paused = false
    $('#panel').hidden = true
    $('#pause').hidden = false
  }
  canvas.focus({ preventScroll: true })
}
$('#copy').onclick = async () => {
  const url = new URL(location.pathname, location.origin)
  url.searchParams.set('beat', meters())
  if (navigator.share) {
    try {
      await navigator.share({
        title: 'Slipstream',
        text: 'I flew ' + meters() + ' m in Slipstream. Can you beat me?',
        url: url.href,
      })
      return
    } catch (error) {
      if (error.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(url.href)
    $('#copy').textContent = 'Challenge link copied!'
  } catch {
    const input = $('#link')
    input.value = url.href
    input.hidden = false
    input.focus()
    input.select()
  }
}
$('#again').onclick = again
$('#pause').onclick = () => panel(true)
function sound() {
  $('#sound').textContent = muted ? 'Sound off' : 'Sound on'
  $('#sound').setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound')
}
$('#sound').onclick = () => {
  muted = !muted
  sound()
  initAudio()
  tone(240, 460)
  try {
    localStorage.setItem('slip.mute', muted ? '1' : '0')
  } catch {}
}
canvas.onpointerdown = (e) => {
  if (pointer !== null || e.button !== 0 || paused) return
  e.preventDefault()
  initAudio()
  pointer = e.pointerId
  canvas.setPointerCapture(pointer)
  sim.hold()
}
canvas.onpointerup = (e) => {
  if (pointer === e.pointerId) {
    pointer = null
    if (!keys) sim.release()
  }
}
canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
  if (pointer === e.pointerId) panel(true)
}
canvas.oncontextmenu = (e) => e.preventDefault()
window.addEventListener('blur', () => {
  if (s.phase === 'play') panel(true)
})
document.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (s.phase !== 'over') {
      if (paused) again()
      else panel(true)
    }
    return
  }
  if (e.code !== 'Space' || e.target.matches?.('button:not(#again), input, a'))
    return
  e.preventDefault()
  if (e.repeat) return
  initAudio()
  if (paused || s.phase === 'over') again()
  keys = true
  sim.hold()
})
document.addEventListener('keyup', (e) => {
  if (keys && e.code === 'Space') {
    keys = false
    if (pointer === null) sim.release()
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && s.phase === 'play') panel(true)
})
function resize() {
  const d = (Math.min(3, devicePixelRatio) * canvas.clientWidth) / W
  canvas.width = Math.round(W * d)
  canvas.height = Math.round(H * d)
  c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)
  dirty = true
}
window.addEventListener('resize', resize)
function circle(x, y, r, f, stroke, lw = 1, start = 0, end = TAU) {
  c.beginPath()
  c.arc(x, y, r, start, end)
  if (f) {
    c.fillStyle = f
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = lw
    c.stroke()
  }
}
function glow(x, y, r, color) {
  const g = c.createRadialGradient(x, y, 1, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  circle(x, y, r, g)
}
function planet(a, chosen) {
  const { x, y } = a
  glow(x, y, 78, a.gold ? '#ffae45aa' : chosen ? '#9c67ffaa' : '#8957ef55')
  circle(x, y, 75, null, chosen ? '#e9d3ff77' : '#936ce444', 1.4)
  c.save()
  c.translate(x, y)
  c.rotate(-0.48)
  const g = c.createLinearGradient(0, -30, 0, 30)
  g.addColorStop(0, a.gold ? '#fffec9' : '#facbff')
  g.addColorStop(0.36, a.gold ? '#ffd24d' : '#ba72ff')
  g.addColorStop(1, a.gold ? '#d44b20' : '#4717ae')
  circle(0, 0, 29, g, a.gold ? '#fff2b5' : '#dfadff', 1.5)
  c.save()
  c.clip()
  for (let i = 0; i < 5; i++) {
    c.fillStyle = '#47148644'
    c.fillRect(-31, -16 + i * 10, 62, 2 + i)
  }
  c.restore()
  c.strokeStyle = a.gold ? '#fff2a5' : '#f1b5ff'
  c.lineWidth = 3
  c.beginPath()
  c.ellipse(0, 0, 46, 10, 0, -0.65, Math.PI + 0.65)
  c.stroke()
  c.restore()
  if (a.gold) chevrons(x, y, 10, '#481846')
}
function chevrons(x, y, size, color) {
  c.strokeStyle = color
  c.lineWidth = 3
  c.beginPath()
  for (const dy of [-4, 4]) {
    c.moveTo(x - size, y + dy + size / 3)
    c.lineTo(x, y + dy - size / 3)
    c.lineTo(x + size, y + dy + size / 3)
  }
  c.stroke()
}
function guide() {
  const o = s.orbit,
    q = sim.launch(),
    a = o.a
  const { mid, greenWidth, goldMid, goldWidth } = q.windows
  const color = q.gold ? '#ffda56' : q.perfect ? '#82ffcb' : '#fff6c2'
  circle(a.x, a.y, o.r, null, '#e1bcff66', 2)
  circle(a.x, a.y, o.r, null, '#63ffba', 9, mid - greenWidth, mid + greenWidth)
  if (a.gold) {
    circle(
      a.x,
      a.y,
      o.r,
      null,
      '#ffda56',
      11,
      goldMid - goldWidth,
      goldMid + goldWidth,
    )
    chevrons(
      a.x + (o.r + 23) * Math.cos(goldMid),
      a.y + (o.r + 23) * Math.sin(goldMid),
      7,
      '#ffda56',
    )
  }
  let x = s.x,
    y = s.y,
    vx = q.vx,
    vy = q.vy
  for (let i = 0; i < 18; i++) {
    x += vx * 0.032
    vy += 245 * 0.032
    y += vy * 0.032
    if (x < 10 || x > 390) {
      vx *= -1
      x = Math.min(390, Math.max(10, x))
    }
    circle(x, y, 2.6 - i * 0.06, color)
  }
  if (q.perfect) circle(s.x, s.y, 20, null, color, 3)
}
// The sky changes continuously with altitude. Keep gold, mint and bright
// pink reserved for gameplay so the launch windows and tide stay legible.
const skies = [
  [0x120b34, 0x271051, 0x471379],
  [0x051a39, 0x123362, 0x11516a],
  [0x150d39, 0x412057, 0x702a52],
  [0x070f29, 0x152751, 0x353d86],
]
let skyMeter = -1,
  sky
function atmosphere() {
  const m = meters()
  if (skyMeter === m) return sky
  skyMeter = m
  const stage = Math.floor(m / 400)
  const blend = (m % 400) / 400
  const a = skies[stage % skies.length]
  const b = skies[(stage + 1) % skies.length]
  sky = c.createLinearGradient(0, 0, 0, H)
  for (let i = 0; i < 3; i++) {
    const rgb = [16, 8, 0].map((shift) => {
      const from = (a[i] >> shift) & 255
      const to = (b[i] >> shift) & 255
      return Math.round(from + (to - from) * blend)
    })
    sky.addColorStop([0, 0.55, 1][i], 'rgb(' + rgb.join(',') + ')')
  }
  return sky
}
function draw() {
  const offset = 463 + s.alt,
    t = reduced ? 0 : s.time
  c.fillStyle = atmosphere()
  c.fillRect(0, 0, W, H)
  // A distant crescent passes on alternating sides as you climb.
  const drift = s.alt * 0.22
  const left = Math.floor(drift / 1100) % 2 === 0
  const x = left ? -30 : W + 30
  const yMoon = (drift % 1100) - 180
  if (yMoon < H + 150) {
    c.save()
    c.beginPath()
    c.arc(x, yMoon, 140, 0, TAU)
    c.clip()
    c.fillStyle = '#cebaff15'
    c.fillRect(0, 0, W, H)
    circle(x + (left ? -34 : 34), yMoon + 10, 141, atmosphere())
    c.restore()
  }
  for (let i = 0; i < 155; i++) {
    const x = (i * 173) % W,
      y = (i * 83 + s.alt * (0.11 + (i % 4) * 0.07)) % H
    circle(
      x,
      y,
      0.55 + (i % 13 === 0 ? 1.1 : 0),
      i % 3 ? '#d7b5ff80' : '#ffffff',
    )
  }
  c.save()
  c.translate(0, offset)
  const target = s.orbit?.a || sim.nearby()
  for (const a of s.stars.slice(-13))
    if (a.y + offset > -90 && a.y + offset < H + 90) planet(a, a === target)
  if (s.orbit) guide()
  else if (target) {
    c.beginPath()
    c.moveTo(s.x, s.y)
    c.lineTo(target.x, target.y)
    c.strokeStyle = '#a78aff99'
    c.lineWidth = 1.5
    c.stroke()
    circle(target.x, target.y, 50, null, s.held ? '#82ffcb' : '#f3cdff', 2)
  }
  if (!reduced) {
    const colors =
      s.chain >= 10
        ? ['#ff5490', '#ffb052', '#ffe57c', '#89ffd9', '#68caff', '#faf6ff']
        : s.chain >= 5
          ? ['#6255ff', '#31dcff', '#7effd0', '#ffffff']
          : s.chain >= 3
            ? ['#ff55ab', '#ffa563', '#fff594']
            : ['#bd59ff', '#fc7bc8', '#ffe983']
    for (let i = 0; i < trail.length; i++) {
      const p = trail[i],
        v = i / trail.length
      const color =
        burst?.gold && flash ? '#ffda56' : colors[Math.floor(v * colors.length)]
      circle(p.x, p.y, 11 * v, color)
    }
    if (burst && flash) {
      const progress = 1 - flash / 0.36
      c.save()
      c.globalAlpha = 1 - progress
      for (let i = 0; i < 22; i++) {
        const angle = (i * TAU) / 22
        const radius = 14 + Math.sqrt(progress) * (42 + ((i * 19) % 48))
        circle(
          burst.x + radius * Math.cos(angle),
          burst.y + radius * Math.sin(angle),
          2 + (i % 3),
          burst.gold ? (i % 2 ? '#fff' : '#ffda56') : colors[i % colors.length],
        )
      }
      c.restore()
    }
  }
  glow(s.x, s.y, 42, '#ffed7a99')
  circle(s.x, s.y, 12, '#fff6ad', '#fff', 2)
  circle(s.x - 3, s.y - 1, 1.8, '#431a6b')
  circle(s.x + 4, s.y - 1, 1.8, '#431a6b')
  if (flash && !reduced)
    circle(s.x, s.y, 16 + (1 - flash / 0.36) * 54, null, '#83ffdc88', 2)
  const y = s.storm
  const tide = c.createLinearGradient(0, y - 48, 0, y + 45)
  tide.addColorStop(0, '#fe236500')
  tide.addColorStop(0.51, '#ff397c99')
  tide.addColorStop(0.52, '#ff95cb')
  tide.addColorStop(0.56, '#ff3277')
  tide.addColorStop(1, '#901357')
  c.fillStyle = tide
  c.fillRect(0, y - 48, W, 760)
  for (let i = 0; i < 35; i++)
    circle(i * 13, y + 4 * Math.sin(i + t * 4), 1 + (i % 3), '#ffcede')
  c.restore()
  const hint = $('#hint')
  const text =
    s.phase === 'ready'
      ? 'Hold to orbit'
      : s.orbit
        ? sim.launch().perfect
          ? 'Release!'
          : 'Release on green'
        : s.held
          ? 'Seeking orbit…'
          : 'Hold again to catch!'
  const sub =
    s.phase === 'ready'
      ? 'Release on green, then hold again'
      : !s.orbit && s.held
        ? 'Keep holding as you approach'
        : ''
  const waiting = s.phase === 'waiting'
  const fork = s.orbit?.a.gold
  const html = waiting
    ? '<strong>Hold to resume</strong>'
    : fork
      ? '<span>Green to launch</span> · <em>Gold to skip a planet</em>'
      : '<strong>' + text + '</strong><br>' + sub
  if (hint.innerHTML !== html) hint.innerHTML = html
  hint.style.top = s.phase === 'ready' ? '45%' : '15%'
  // Never hide the catch cue while the player is drifting without a hold.
  const needsCatch = !s.orbit && !s.held
  hint.hidden =
    (!waiting && !fork && !needsCatch && s.alt > 680) || s.phase === 'over'
  $('#notice').hidden = waiting || fork || s.time > until
  $('#score b').textContent = meters() + ' m'
  const record = goal
    ? meters() > goal
      ? 'Beat ' + goal + ' m ✓'
      : 'Challenge · Beat ' + goal + ' m'
    : 'Best ' + best + ' m'
  $('#score span').textContent =
    record + (s.chain >= 2 ? ' · Streak ×' + s.chain : '')
}
function frame(now) {
  acc += Math.min(0.05, (now - stamp) / 1000)
  stamp = now
  while (acc >= step) {
    if (!paused && s.phase === 'play') {
      sim.tick()
      dirty = true
      flash = Math.max(0, flash - step)
      if (!reduced) {
        trail.push({ x: s.x, y: s.y })
        while (trail.length > 28 + Math.min(s.chain, 10) * 2) trail.shift()
      }
      if (meters() > best) best = meters()
    }
    acc -= step
  }
  if (dirty || (!paused && s.phase !== 'over')) draw()
  dirty = false
  requestAnimationFrame(frame)
}
reset()
resize()
sound()
requestAnimationFrame(frame)
