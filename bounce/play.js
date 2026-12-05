'use strict'
const $ = (q) => document.querySelector(q),
  canvas = $('canvas'),
  c = canvas.getContext('2d'),
  ink = '#13243e',
  sun = '#ffdc39',
  paper = '#fffdf0',
  pink = '#ff5567'
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const params = new URLSearchParams(location.search)
const target = Number(params.get('beat'))
const challenge =
  Number.isSafeInteger(target) && target > 0 && target <= 99999999
let seed
let best = 0,
  sound = true,
  audio,
  game,
  s,
  paused = false,
  pointer = null,
  keys = new Set(),
  cursor = null,
  fx = [],
  trail = [],
  banner = '',
  until = 0,
  aimTime = 0,
  impact = 0
try {
  best = +localStorage.getItem('ink.best') || 0
  sound = localStorage.getItem('ink.sound') !== 'off'
} catch {}
function tone(a, b, d = 0.15, delay = 0) {
  if (!sound || !audio) return
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime + delay
  o.frequency.setValueAtTime(a, t)
  o.frequency.exponentialRampToValueAtTime(b, t + d)
  g.gain.setValueAtTime(0.09, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + d)
  o.connect(g).connect(audio.destination)
  o.start(t)
  o.stop(t + d)
}
function unlock() {
  if (sound && window.AudioContext) {
    audio = audio || new AudioContext()
    if (audio.state === 'suspended') audio.resume()
  }
}
function eventFX(type, e) {
  if (type === 'wall') {
    tone(175, 90, 0.06)
    return
  }
  if (type === 'over') {
    tone(300, 63, 0.45)
    record()
    panel()
    return
  }
  const star = type === 'star'
  const trick = type === 'trick'
  if (trick) {
    const name = e.banked ? 'BANK SHOT' : e.tilted ? 'TRICK SHOT' : 'HOOP'
    banner = name + ' +' + e.points
    until = s.time + 0.83
    for (let i = 0; i < 3; i++)
      tone(620 * 1.26 ** i, 840 * 1.26 ** i, 0.18, i * 0.058)
  } else if (star) {
    tone(980, 1380)
    fx.push({ x: e.x, y: e.y, life: 0.65, vx: 0, vy: -80, text: '+5' })
  } else {
    aimTime = 0
    impact = s.time
    banner = e.rocket ? 'ROCKET!' : e.perfect ? 'BULLSEYE!' : 'BOING!'
    until = s.time + 0.62
    tone(180, 520 + (s.combo % 3) * 90, 0.21)
    if (e.rocket)
      for (let i = 0; i < 6; i++)
        tone(420 + i * 130, 520 + i * 160, 0.2, i * 0.05)
  }
  if (!reduced)
    for (let i = 0; i < (trick ? 32 : 15); i++)
      fx.push({
        x: star || trick ? e.x : s.x,
        y: star || trick ? e.y : s.y,
        life: 0.32 + Math.random() * 0.22,
        vx: Math.random() * 400 - 200,
        vy: Math.random() * 370 - 120,
        color: [sun, pink, paper, ink][i % 4],
      })
}
function record() {
  if (game.score() > best) {
    best = game.score()
    try {
      localStorage.setItem('ink.best', best)
    } catch {}
  }
  $('#best').textContent = 'Best ' + best
}
function panel() {
  const over = s.phase === 'over'
  $('#panel').hidden = !over && !paused
  $('h2').textContent = over ? 'Splat!' : 'Paused'
  $('article p').textContent =
    game.score() +
    ' points · ' +
    s.hits +
    (s.hits === 1 ? ' bounce' : ' bounces') +
    (s.rockets
      ? ' · ' + s.rockets + (s.rockets === 1 ? ' rocket' : ' rockets')
      : '')
  $('#tricks').textContent = s.tricks
    ? s.tricks +
      (s.tricks === 1 ? ' hoop' : ' hoops') +
      ' · +' +
      s.trickPoints +
      ' points'
    : 'Draw a slope to hit pink hoops.'
  $('#chain').textContent = s.tricks
    ? 'Best chain ' +
      s.bestStreak +
      (s.banks
        ? ' · Wall shots ' + s.banks
        : ' · Bank off a wall for bonus points!')
    : 'Chain hoops for up to 3× points.'
  $('#share').hidden = !over || game.score() === 0
  $('#share').textContent =
    challenge && game.score() > target ? 'Challenge back' : 'Challenge a friend'
  $('#link').hidden = true
  if (over && challenge) {
    $('h2').textContent =
      game.score() > target
        ? 'You beat ' + target + '!'
        : target + 1 - game.score() + ' more to win!'
  }
  $('#again').textContent = over ? 'Bounce again' : 'Resume'
  $('#pause').textContent = paused ? '▶' : 'Ⅱ'
  $('#pause').setAttribute('aria-label', paused ? 'Resume' : 'Pause')
  if (over || paused) {
    pointer = null
    keys.clear()
    $('#again').focus({ preventScroll: true })
  }
}
function reset() {
  if (game) record()
  // A challenge reproduces the star layout independently of cosmetic effects.
  seed = challenge
    ? Number(params.get('seed')) >>> 0
    : (Math.random() * 4294967296) >>> 0
  let state = seed
  game = Ink.create(() => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }, eventFX)
  s = game.s
  paused = false
  pointer = cursor = null
  keys.clear()
  fx = []
  trail = []
  until = impact = aimTime = 0
  record()
  panel()
}
function pause() {
  if (s.phase !== 'over') {
    paused = !paused
    panel()
    if (!paused) canvas.focus({ preventScroll: true })
  }
}
$('#share').onclick = async () => {
  const link = new URL(location.href)
  link.search = new URLSearchParams({ beat: game.score(), seed })
  link.hash = ''
  if (navigator.share) {
    try {
      await navigator.share({
        text: 'Can you beat my ' + game.score() + ' in Ink Bounce?',
        url: link.href,
      })
      return
    } catch (error) {
      if (error.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(link.href)
    $('#share').textContent = 'Challenge link copied!'
  } catch {
    const input = $('#link')
    input.hidden = false
    input.value = link.href
    input.select()
  }
}
$('#pause').onclick = pause
$('#again').onclick = () => {
  unlock()
  if (paused) pause()
  else reset()
  canvas.focus({ preventScroll: true })
}
$('#restart').onclick = () => {
  reset()
  canvas.focus({ preventScroll: true })
}
function soundUI() {
  $('#sound').textContent = sound ? 'Sound on' : 'Sound off'
}
$('#sound').onclick = () => {
  sound = !sound
  unlock()
  tone(330, 550)
  soundUI()
  try {
    localStorage.setItem('ink.sound', sound ? 'on' : 'off')
  } catch {}
}
function point(e) {
  const b = canvas.getBoundingClientRect()
  return {
    x: ((e.clientX - b.left) * 400) / b.width,
    y: ((e.clientY - b.top) * 620) / b.height,
  }
}
canvas.onpointerdown = (e) => {
  if (paused || pointer || e.button !== 0) return
  unlock()
  canvas.setPointerCapture(e.pointerId)
  cursor = null
  pointer = { ...point(e), id: e.pointerId, hits: s.hits }
  game.pad(pointer.x, pointer.y)
}
canvas.onpointermove = (e) => {
  if (!pointer || pointer.id !== e.pointerId || pointer.hits !== s.hits) return
  const p = point(e)
  game.pad(pointer.x, pointer.y, p.x - pointer.x, p.y - pointer.y)
}
canvas.onlostpointercapture = () => {
  pointer = null
}
document.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    pause()
    return
  }
  if (e.code === 'KeyR') {
    reset()
    return
  }
  if (paused || s.phase === 'over') return
  if (e.code === 'Space' && e.target.matches?.('button, input, a')) return
  if (e.code.startsWith('Arrow') || e.code === 'Space') {
    e.preventDefault()
    unlock()
    keys.add(e.code)
    cursor = cursor || { x: s.x, y: 410 }
    $('#help').textContent = 'Arrows aim · Space draws · A / D tilt · R retries'
    if (e.code === 'Space' && !e.repeat) stamp()
  }
})
function stamp() {
  const tilt = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
  if (tilt) game.pad(cursor.x - 53, cursor.y - tilt * 25, 106, tilt * 50)
  else game.pad(cursor.x, cursor.y)
}
document.addEventListener('keydown', (e) => {
  if (e.code === 'KeyD' || e.code === 'KeyA') keys.add(e.code)
})
document.addEventListener('keyup', (e) => keys.delete(e.code))
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    record()
    if (!paused && s.phase === 'play') pause()
  }
})
window.addEventListener('pagehide', record)
function resize() {
  const k = (Math.min(3, devicePixelRatio) * canvas.clientWidth) / 400
  canvas.width = 400 * k
  canvas.height = 620 * k
  c.setTransform(k, 0, 0, k, 0, 0)
  c.lineCap = c.lineJoin = 'round'
  if (s) draw()
}
window.addEventListener('resize', resize)
function paint(f, b, w = 3) {
  if (f) {
    c.fillStyle = f
    c.fill()
  }
  if (b) {
    c.strokeStyle = b
    c.lineWidth = w
    c.stroke()
  }
}
function oval(x, y, r, h, f, b, w) {
  c.beginPath()
  c.ellipse(x, y, r, h, 0, 0, Math.PI * 2)
  paint(f, b, w)
}
function line(x, y, u, v, b, w) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  paint(null, b, w)
}
function label(t, x, y, n, f = paper, align = 'center') {
  c.font = 'italic 1000 ' + n + 'px system-ui'
  c.textAlign = align
  c.strokeStyle = ink
  c.lineWidth = 5
  c.strokeText(t, x, y)
  c.fillStyle = f
  c.fillText(t, x, y)
}
function star(x, y, r) {
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2,
      k = i % 2 ? r * 0.52 : r
    c.lineTo(x + k * Math.cos(a), y + k * Math.sin(a))
  }
  c.closePath()
  paint(sun, ink, 2.6)
  oval(x - 3, y - 3, 2, 2, paper)
}
function triangle(x, y, w, h, color) {
  c.beginPath()
  c.moveTo(x - w, y)
  c.lineTo(x, y + h)
  c.lineTo(x + w, y)
  c.closePath()
  paint(color, ink, 2)
}
function boost() {
  c.save()
  if (!reduced) {
    c.globalAlpha = 0.65 * Math.min(1, s.rocket * 4)
    for (let i = 0; i < 24; i++) {
      const x = (i * 149) % 400,
        y = ((i * 113 + s.time * (980 + (i % 4) * 170)) % 740) - 80
      line(x, y, x, y + 22 + (i % 5) * 11, paper, 2 + (i % 3))
    }
  }
  c.globalAlpha = 1
  c.translate(s.x, s.y - s.cam)
  c.rotate(Math.atan2(s.vx, Math.max(500, -s.vy)))
  const length = reduced
    ? 40
    : (85 + 12 * Math.sin(s.time * 32)) * Math.min(1, s.rocket * 4)
  triangle(0, 21, 14, length, '#ff8127')
  triangle(0, 21, 8, length * 0.58, sun)
  triangle(-19, 28, 9, -30, pink)
  triangle(19, 28, 9, -30, pink)
  oval(0, 0, 26, 33, paper, ink)
  oval(0, -30, 12, 7, pink, ink)
  c.restore()
}
function charge() {
  const filled = s.rocket ? 3 : s.combo % 3
  for (let i = 0; i < 3; i++) {
    const x = 163 + i * 23
    oval(x, 28, 8, 8, i < filled ? sun : paper, ink, 2.5)
    if (i < filled) oval(x - 2, 25, 2, 2, paper)
  }
  c.save()
  c.translate(236, 28)
  c.rotate(0.55)
  triangle(0, 8, 5, 6 + filled * 2, sun)
  triangle(-6, 8, 4, -10, pink)
  triangle(6, 8, 4, -10, pink)
  oval(0, -2, 7, 13, paper, ink, 2)
  oval(0, -4, 3, 3, s.rocket ? sun : pink, ink, 1.6)
  c.restore()
}
function ball(x, y) {
  c.save()
  c.translate(x, y)
  c.rotate(s.vx * 0.0008)
  const squash = impact ? Math.max(0, 1 - (s.time - impact) * 9) : 0
  c.scale(1 + squash * 0.3, 1 - squash * 0.25)
  oval(1, 3, 22, 22, ink)
  oval(0, 0, 22, 22, pink, ink, 3)
  oval(-11, -12, 4, 2, paper)
  for (const i of [-1, 1]) {
    oval(i * 7, -3, 6, 8, paper, ink, 1.8)
    oval(i * 7 + s.vx * 0.004, -3, 2.6, 4, ink)
  }
  c.beginPath()
  c.moveTo(-8, 7)
  c.quadraticCurveTo(0, 20, 9, 6)
  c.closePath()
  paint(paper, ink, 2)
  c.restore()
}
function spring(p) {
  c.save()
  c.globalAlpha *= Math.min(1, p.life * 3)
  const x = p.x,
    y = p.y - s.cam,
    w = p.w / 2,
    h = w * p.slope
  line(x - w, y - h + 4, x + w, y + h + 4, ink, 10)
  line(x - w, y - h, x + w, y + h, ink, 13)
  line(x - w, y - h, x + w, y + h, paper, 6)
  line(x - w * 0.32, y - h * 0.32, x + w * 0.32, y + h * 0.32, sun, 8)
  c.restore()
}
function hoop(preview) {
  const { x } = s.hoop,
    y = s.hoop.y - s.cam
  const pulse = reduced ? 0 : 2 * Math.sin(s.time * 6)
  oval(x, y + 2, 34 + pulse, 34 + pulse, null, ink, 12)
  oval(x, y, 34 + pulse, 34 + pulse, null, pink, 7)
  c.setLineDash([8, 12])
  oval(x, y, 34 + pulse, 34 + pulse, null, paper, 5)
  c.setLineDash([])
  const mult = Math.min(3, s.streak + 1)
  const reward = preview?.points
    ? '+' + preview.points
    : mult > 1
      ? mult + '×'
      : '+60'
  label(reward, x, y + 6, 17, preview?.points ? '#65ffac' : paper)
}
function guide({ dots, points, banked }) {
  const hit = points > 0
  for (const p of dots)
    oval(p.x, p.y - s.cam, 4, 4, hit ? '#65ffac' : paper, ink, 1.8)
  if (hit) {
    const x = s.hoop.x,
      y = s.hoop.y - s.cam
    oval(x, y, 43, 43, null, '#65ffac', 4)
    if (banked) label('BANK!', x, y + 66, 18, '#65ffac')
  }
}
function draw() {
  const g = c.createLinearGradient(0, 0, 0, 620)
  g.addColorStop(0, s.rocket ? '#a68cf9' : '#28c7ef')
  g.addColorStop(1, '#c1fbff')
  c.fillStyle = g
  c.fillRect(0, 0, 400, 620)
  c.globalAlpha = 0.17
  for (let y = (-s.cam * 0.25) % 30; y < 620; y += 30)
    line(0, y, 400, y, '#066e9e', 1)
  for (let x = 20; x < 400; x += 30) line(x, 0, x, 620, '#066e9e', 1)
  c.globalAlpha = 0.85
  for (let i = 0; i < 6; i++) {
    const x = i % 2 ? 393 : 6,
      y = ((i * 137 - s.cam * 0.45) % 820) - 70
    for (let j = -1; j <= 1; j++)
      oval(x + j * 39, y + Math.abs(j) * 14, 41, 36, paper)
    line(x - 86, y + 47, x + 86, y + 47, '#99e9ff', 5)
  }
  c.globalAlpha = 1
  for (const a of s.items) star(a.x, a.y - s.cam, 18)
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1],
      b = trail[i]
    line(a.x, a.y - s.cam, b.x, b.y - s.cam, s.rocket ? sun : paper, i * 1.2)
  }
  const preview = s.pad && game.preview()
  if (s.hoop) hoop(preview)
  if (s.pad) {
    guide(preview)
    spring(s.pad)
  } else if (
    s.hoop &&
    s.vy >= 0 &&
    s.y - s.cam < 390 &&
    !s.tricks &&
    s.hits <= 4
  ) {
    const right = s.hoop.x > s.x
    label('Draw a slope toward the pink hoop', 200, 526, 17)
    // The ball launches toward the lower end of the tilted spring.
    spring({
      x: 200,
      y: 570 + s.cam,
      w: 90,
      slope: right ? 0.43 : -0.43,
      life: 0.24,
    })
  }
  if (cursor) {
    c.globalAlpha = 0.42
    spring({ ...cursor, y: cursor.y + s.cam, w: 125, slope: 0, life: 1 })
    c.globalAlpha = 1
  }
  if (s.phase === 'ready') {
    label('Draw a spring below me', 200, 319, 23)
    c.globalAlpha = 0.65
    spring({ x: 200, y: 400, w: 160, slope: 0, life: 1 })
    c.globalAlpha = 1
    label('Tap here to bounce', 200, 448, 19)
    label('Hit the yellow middle', 200, 532, 18, sun)
    label('3 in a row = rocket boost', 200, 558, 18)
  }
  if (s.rocket) boost()
  ball(s.x, s.y - s.cam)
  for (const p of fx) {
    if (p.text) label(p.text, p.x, p.y - s.cam, 20, sun)
    else oval(p.x, p.y - s.cam, 4, 4, p.color)
  }
  label(game.score(), 17, 41, 32, paper, 'left')
  const distance = Math.floor((245 - s.top) / 10) + ' m'
  const goal = game.score() > target ? 'Beaten!' : 'Beat ' + target
  label(
    challenge ? goal : distance,
    384,
    39,
    challenge ? 16 : 20,
    paper,
    'right',
  )
  charge()
  if (until > s.time && !(s.hoop && s.vy >= 0)) label(banner, 200, 94, 29, sun)
}
let last = 0,
  acc = 0
function frame(now) {
  const delta = Math.min(0.05, (now - last) / 1000)
  last = now
  if (!paused && s.phase !== 'over') {
    if (cursor) {
      cursor.x = Math.max(
        18,
        Math.min(
          382,
          cursor.x +
            delta * 490 * (keys.has('ArrowRight') - keys.has('ArrowLeft')),
        ),
      )
      cursor.y = Math.max(
        75,
        Math.min(
          584,
          cursor.y +
            delta * 490 * (keys.has('ArrowDown') - keys.has('ArrowUp')),
        ),
      )
    }
    // Give a short aiming window per descent, even on a small touchscreen.
    // Repeated taps cannot extend it.
    const aiming =
      s.vy > 0 && s.hits && pointer && pointer.hits === s.hits && aimTime < 0.65
    if (aiming) aimTime += delta
    const learning =
      s.hoop && s.vy >= 0 && !s.tricks && s.hits <= 3 && s.y - s.cam < 380
    acc += delta * (aiming ? 0.38 : learning ? 0.62 : 1)
    while (acc >= Ink.dt) {
      game.step()
      acc -= Ink.dt
    }
    if (!reduced) {
      trail.push({ x: s.x, y: s.y })
      if (trail.length > 16) trail.shift()
    }
    for (const p of fx) {
      p.x += p.vx * delta
      p.y += p.vy * delta
      p.life -= delta
    }
    fx = fx.filter((p) => p.life > 0)
    draw()
  }
  requestAnimationFrame(frame)
}
resize()
soundUI()
reset()
requestAnimationFrame(frame)
