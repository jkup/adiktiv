'use strict'
const $ = (q) => document.querySelector(q),
  canvas = $('canvas'),
  c = canvas.getContext('2d')
const { width: W, height: H, hz, length: ticks } = EchoRoom
const pink = '#ff367a',
  gold = '#ffdb42',
  mint = '#66ffe4',
  ink = '#130920',
  tau = Math.PI * 2
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
let game,
  s,
  active,
  paused,
  target,
  pointer,
  particles = [],
  clock = 0,
  best = 0,
  sound = true,
  audio,
  banner = '',
  expires = 0
const keys = new Set()
const today = () => new Date().toISOString().slice(0, 10)
let { day, seed, beat } = EchoRoom.challenge(location.href, today())
let runSeed, previousBest, beaten
const bestKey = () => (day ? 'echoDaily-' + day : 'echoBest')
const dayLabel = () =>
  new Date(day + 'T12:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
$('#mode').onclick = () => {
  if (active && !s.over) return
  day = day ? '' : today()
  seed = beat = null
  history.replaceState(null, '', EchoRoom.challengeURL(location.href, day))
  reset()
}
$('#share').onclick = async () => {
  const title = day ? 'Echo Room · ' + dayLabel() : 'Echo Room'
  const text =
    title + ' — ' + s.score + ' points, loop ' + s.loop + '. Can you beat me?'
  const url = EchoRoom.challengeURL(location.href, day, runSeed, s.score)
  const message = text + ' ' + url
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url })
      return
    } catch (error) {
      if (error.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(message)
    $('#share').textContent = 'Challenge copied!'
  } catch {
    const field = $('#copy')
    field.value = message
    field.hidden = false
    field.select()
  }
}
try {
  sound = localStorage.echoSound !== 'off'
} catch {}
function unlock() {
  if (!sound || !window.AudioContext) return
  if (!audio) audio = new AudioContext()
  if (audio.state === 'suspended') audio.resume()
}
function note(f, end, d = 0.14, delay = 0) {
  if (!audio || !sound) return
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime + delay
  o.type = 'triangle'
  o.frequency.setValueAtTime(f, t)
  o.frequency.exponentialRampToValueAtTime(end, t + d)
  g.gain.setValueAtTime(0.001, t)
  g.gain.exponentialRampToValueAtTime(0.16, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.001, t + d)
  o.connect(g).connect(audio.destination)
  o.start(t)
  o.stop(t + d)
}
function soundLabel() {
  $('#audio').textContent = sound ? 'Sound on' : 'Sound off'
  $('#audio').setAttribute('aria-label', sound ? 'Mute sound' : 'Enable sound')
}
$('#audio').onclick = () => {
  sound = !sound
  soundLabel()
  unlock()
  note(500, 700)
  try {
    localStorage.echoSound = sound ? 'on' : 'off'
  } catch {}
}
function reset() {
  best = 0
  try {
    best = Number(localStorage[bestKey()]) || 0
  } catch {}
  $('#mode').setAttribute('aria-pressed', String(!!day))
  $('#mode').textContent = day ? 'Daily · ' + dayLabel() + ' ×' : 'Play daily'
  $('#mode').disabled = false
  $('#sharing').hidden = true
  $('#copy').hidden = true
  previousBest = best
  beaten = false
  runSeed = seed ?? Math.floor(Math.random() * 4294967296)
  game = EchoRoom.create(EchoRoom.seeded(runSeed), effect, day)
  s = game.s
  paused = active = false
  pointer = target = null
  particles = []
  keys.clear()
  banner = ''
  expires = acc = 0
  $('#panel').hidden = true
  $('#pause').disabled = true
  ui()
}
function ui() {
  $('#loop').textContent = String(s.loop).padStart(2, '0')
  $('#score').textContent = s.score
  $('#record').textContent = beat == null ? 'Best' : beaten ? 'Beat ✓' : 'Beat'
  $('#best').textContent = beat ?? best
  if (s.over) return
  const text = !active
    ? day
      ? 'Same crystals for everyone · Tap, drag or use arrows'
      : 'Tap to move, drag or use arrows'
    : s.taken && s.streak && s.shield
      ? 'Close dodges this loop · ' +
        s.streak +
        ' · Next +' +
        15 * Math.min(5, s.streak + 1)
      : s.taken === 0
        ? 'Get one crystal before time runs out!'
        : s.shield
          ? 'Shield ready · Dodge the pink echoes'
          : 4 - (s.taken % 4) + ' more this loop for a shield'
  if ($('#status').textContent !== text) $('#status').textContent = text
}
function modal(loss) {
  pointer = target = null
  keys.clear()
  $('#panel').hidden = false
  $('#eyebrow').textContent =
    'Loop ' + s.loop + ' · ' + s.total + ' gems · ' + s.dodges + ' dodges'
  $('h2').textContent = loss ? s.score + ' points' : 'Paused'
  $('#result').textContent = loss ? s.over : 'Your echoes are frozen.'
  const outcome = beat != null
    ? beaten
      ? 'Challenge won by ' + (s.score - beat) + ' points!'
      : s.score === beat
        ? 'Tied at ' + beat + '! One more pickup wins.'
        : (beat - s.score) + ' points behind the target of ' + beat
    : loss && s.score > previousBest
      ? 'New personal best!'
      : ''
  $('#outcome').hidden = !loss || !outcome
  $('#outcome').textContent = outcome
  $('#again').textContent = loss ? 'Try again' : 'Resume'
  $('#pause').disabled = true
  $('#replay').hidden = !s.collision
  if (s.collision) prepareReplay(s.collision)
  if (loss) {
    $('#mode').disabled = false
    $('#sharing').hidden = false
    $('#share').textContent = beaten ? 'Challenge back' : 'Share challenge'
    $('#status').textContent = day
      ? 'Daily · ' + dayLabel() + ' · Same crystals on every retry'
      : 'Try daily for the same crystals as your friends'
  }
  $('#again').focus({ preventScroll: true })
}
let replayStart = 0
function prepareReplay({ player, ghost }) {
  const points = player.concat(ghost)
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const x = Math.min(...xs),
    y = Math.min(...ys)
  const w = Math.max(...xs) - x,
    h = Math.max(...ys) - y
  $('#replay svg').setAttribute(
    'viewBox',
    [x - 34, y - 34, w + 68, h + 68].join(' '),
  )
  for (const [id, path] of [
    ['#present', player],
    ['#past', ghost],
  ]) {
    $(id).setAttribute('d', 'M' + path.map((p) => p.x + ' ' + p.y).join('L'))
  }
  const last = player.length - 1
  $('#impact').setAttribute('cx', (player[last].x + ghost[last].x) / 2)
  $('#impact').setAttribute('cy', (player[last].y + ghost[last].y) / 2)
  replayStart = performance.now()
  drawReplay(replayStart)
}
function drawReplay(now) {
  const { player, ghost } = s.collision
  const last = player.length - 1
  // Half speed with a beat at impact. Retry is always available.
  const progress = reduced
    ? 1
    : Math.min(1, (Math.max(0, now - replayStart) % 2900) / 2000)
  const i = Math.floor(last * progress)
  for (const [id, p] of [
    ['#runner', player[i]],
    ['#hunter', ghost[i]],
  ]) {
    $(id).setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')')
  }
  $('#impact').style.visibility = i === last ? 'visible' : 'hidden'
}
function pause() {
  if (active && !paused && !s.over) {
    paused = true
    modal(false)
  }
}
function resume() {
  unlock()
  if (s.over) reset()
  else {
    paused = false
    $('#panel').hidden = true
    $('#pause').disabled = false
  }
  canvas.focus({ preventScroll: true })
}
$('#pause').onclick = pause
$('#again').onclick = resume
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('blur', pause)
function effect(type, p) {
  if (s.score > best) {
    best = s.score
    try {
      localStorage[bestKey()] = best
    } catch {}
  }
  const color = type === 'gem' ? mint : type === 'shield' ? gold : pink
  let text = ''
  if (type === 'gem') {
    const f = 330 * 2 ** ([0, 3, 7, 10, 12, 15, 19, 22][(s.taken - 1) % 8] / 12)
    note(f, f * 1.04)
    text = '+' + p.points
  } else if (type === 'graze') {
    const level = Math.min(5, p.streak)
    note(400 + 80 * level, 1200, 0.12)
    note(800 + 100 * level, 1800, 0.1, 0.05)
    text = (level > 1 ? 'Dodge ×' + level : 'Close!') + ' +' + p.points
    if (!reduced)
      particles.push({ ring: true, x: p.x, y: p.y, vy: 0, life: 0.32 })
  } else if (type === 'hit') {
    note(280, 55)
    text = 'Shield broken'
  } else if (type === 'shield') {
    note(650, 1300, 0.25)
    text = 'Shield!'
  } else if (type === 'loop') {
    note(155, 310)
    note(310, 620, 0.18, 0.1)
    const ghosts = s.ghosts.length
    banner = ghosts === 1
      ? 'Dodge your first echo!'
      : ghosts % 5 === 0
        ? ghosts * 5 + ' seconds · ' + ghosts + ' echoes!'
        : 'ECHO ' + ghosts
    expires = clock + 0.74
  } else if (type === 'end') {
    note(230, 38, 0.55)
    modal(true)
  }
  if (beat != null && !beaten && s.score > beat) {
    beaten = true
    banner = 'Challenge beaten!'
    expires = clock + 1.15
    note(660, 990, 0.2)
    note(990, 1320, 0.24, 0.12)
  }
  if (text)
    particles.push({
      x: Math.max(66, Math.min(W - 66, p.x)),
      y: Math.max(68, p.y) - 22,
      text,
      color,
      life: 0.72,
    })
  if (!reduced)
    for (let i = 0; i < 13; i++) {
      const a = Math.random() * tau,
        v = 40 + Math.random() * 160
      particles.push({
        x: p.x,
        y: p.y,
        vx: v * Math.cos(a),
        vy: v * Math.sin(a),
        life: 0.4,
        color,
      })
    }
  ui()
}
function begin() {
  unlock()
  active = true
  $('#mode').disabled = true
  $('#pause').disabled = false
  ui()
}
function point(e) {
  const b = canvas.getBoundingClientRect()
  target = {
    x: ((e.clientX - b.left) * W) / b.width,
    y: ((e.clientY - b.top) * H) / b.height,
  }
}
canvas.onpointerdown = (e) => {
  if (e.button !== 0 || paused || s.over || pointer !== null) return
  begin()
  pointer = e.pointerId
  canvas.setPointerCapture(pointer)
  point(e)
}
canvas.onpointermove = (e) => {
  if (pointer === e.pointerId) point(e)
}
canvas.onlostpointercapture = (e) => {
  if (pointer === e.pointerId) pointer = null
}
const dirs = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
}
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  if (['Escape', 'KeyP'].includes(e.code) && !e.repeat) {
    if (paused) resume()
    else pause()
    return
  }
  if ((s.over || paused) && ['Space', 'Enter'].includes(e.code)) {
    if (e.target.matches('button:not(#again), input, a')) return
    e.preventDefault()
    if (!e.repeat) resume()
    return
  }
  if (!dirs[e.code] || paused || s.over) return
  e.preventDefault()
  if (!active) begin()
  target = null
  keys.add(e.code)
})
document.addEventListener('keyup', (e) => keys.delete(e.code))
function move() {
  let x = 0,
    y = 0
  if (target) {
    x = ((target.x - s.p.x) * hz) / 305
    y = ((target.y - s.p.y) * hz) / 305
  } else
    for (const k of keys) {
      x += dirs[k][0]
      y += dirs[k][1]
    }
  game.tick(x, y)
}
function resize() {
  const z = (Math.min(3, devicePixelRatio) * canvas.clientWidth) / W
  canvas.width = Math.round(W * z)
  canvas.height = Math.round(H * z)
  c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)
}
function circle(x, y, r, f, stroke, w = 2) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  if (f) {
    c.fillStyle = f
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = w
    c.stroke()
  }
}
function poly(d, fill, stroke, w = 2) {
  const path = new Path2D(d)
  c.fillStyle = fill
  c.fill(path)
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = w
    c.stroke(path)
  }
}
function label(t, x, y, color, size = 15) {
  c.font = '900 ' + size + 'px system-ui'
  c.textAlign = 'center'
  c.lineWidth = 5
  c.strokeStyle = ink
  c.strokeText(t, x, y)
  c.fillStyle = color
  c.fillText(t, x, y)
}
function ghost(p, warn) {
  c.save()
  c.translate(p.x, p.y)
  c.shadowColor = pink
  c.shadowBlur = 12
  poly(
    'M-15 14V-1A15 15 0 0 1 15 -1V14L8 9L3 15L-3 9L-9 15L-12 10Z',
    warn ? '#6d183c' : pink,
    '#ff97b7',
  )
  c.shadowBlur = 0
  poly('M-11 -6L-2 -2L-3 2H-9ZM11 -6L2 -2L3 2H9Z', ink)
  poly('M-6 4H6L3 9L1 5H-1L-3 9Z', '#fff')
  c.restore()
}
function draw() {
  c.clearRect(0, 0, W, H)
  const t = reduced ? 0 : clock
  for (let x = 10; x < W; x += 25)
    for (let y = 10; y < H; y += 25) circle(x, y, 1, '#54304d')
  const left = (ticks - s.frame) / hz
  const bar = $('.meter i')
  bar.style.transform = 'scaleX(' + left / 5 + ')'
  bar.style.background = s.taken ? mint : left < 2 ? pink : gold
  if (active) {
    label(left.toFixed(1) + 's', W / 2, 29, s.taken ? mint : gold)
    for (let i = Math.max(0, s.frame - 90); i < s.frame; i += 4)
      circle(s.path[i].x, s.path[i].y, 2, '#ffee897a')
  } else {
    label('GRAB THE CRYSTAL', 210, 90, mint, 17)
    for (let y = 184; y < 249; y += 13) circle(210, y, 2, '#ffef98')
    label('YOU', 210, 325, gold)
    label('Collect at least one crystal each loop.', 210, 378, '#ffe4f0', 17)
    label('Every 5 seconds, your path', 210, 405, '#ffe4f0', 17)
    label('returns as a ghost. Dodge it!', 210, 430, '#ff77a9', 17)
    label('Close dodges earn bonus points', 210, 468, gold, 15)
  }
  if (active && left < 1.25) {
    c.globalAlpha = 0.45
    for (let i = 0; i < ticks - 160; i += 8)
      circle(s.path[i].x, s.path[i].y, 2, pink)
    ghost(s.path[0], true)
    c.globalAlpha = 1
    // In Daily you can set up the next loop or chase one last pickup.
    if (s.nextLoop) {
      const { x, y } = s.nextLoop
      c.save()
      c.translate(x, y)
      poly('M0 -13L10 0L0 13L-10 0Z', ink, mint)
      label('NEXT', 0, y < 60 ? 32 : -20, mint, 12)
      c.restore()
    }
  }
  for (const g of s.ghosts) {
    for (let i = Math.max(0, s.frame - 40); i < s.frame; i += 4)
      circle(g.path[i].x, g.path[i].y, 4, '#ff25734d')
    for (let i = s.frame + 6; i <= Math.min(ticks, s.frame + 45); i += 5)
      circle(g.path[i].x, g.path[i].y, 2, '#ff7eaeaa')
    if (left < 0.8) circle(g.path[0].x, g.path[0].y, 20, null, '#ff507e88')
    const pos = g.path[s.frame]
    if (g.close) circle(pos.x, pos.y, 24, null, '#ffdd73', 2)
    ghost(pos, s.frame <= 48)
  }
  const q = s.target
  c.save()
  c.translate(q.x, q.y)
  circle(0, 0, 22 + 2 * Math.sin(t * 5), null, mint + '77')
  c.shadowBlur = 16
  c.shadowColor = mint
  poly('M0 -17L13 0L0 17L-13 0Z', mint, '#ecffff')
  c.shadowBlur = 0
  poly('M0 -12L9 0L0 12Z', '#008b9f')
  poly('M-9 0L0 -12V0Z', '#fff')
  c.restore()
  if (target && Math.hypot(target.x - s.p.x, target.y - s.p.y) > 18)
    circle(target.x, target.y, 7, null, gold)
  c.save()
  c.translate(s.p.x, s.p.y)
  if (s.shield || s.immune)
    circle(0, 0, 24, '#ffe75020', s.shield ? gold : '#fff', 3)
  c.shadowBlur = 15
  c.shadowColor = gold
  poly(
    'M-4 -16Q0 -20 4 -16L16 -4Q20 0 16 4L4 16Q0 20 -4 16L-16 4Q-20 0 -16 -4Z',
    gold,
    '#fff5ac',
  )
  c.shadowBlur = 0
  for (const x of [-5, 5]) {
    c.fillStyle = ink
    c.fillRect(x - 2, -5, 4, 8)
  }
  c.restore()
  for (const p of particles) {
    c.globalAlpha = Math.min(1, p.life * 4)
    if (p.ring) circle(p.x, p.y, 23 + (0.32 - p.life) * 148, null, gold, 3)
    else if (p.text) label(p.text, p.x, p.y, p.color, 19)
    else circle(p.x, p.y, 2.8, p.color)
  }
  c.globalAlpha = 1
  if (clock < expires) label(banner, W / 2, 59, '#ff77a9', 20)
}
let last = 0,
  acc = 0
function frame(now) {
  const dt = Math.min(0.08, (now - last) / 1000)
  last = now
  if (s.collision && !reduced) drawReplay(now)
  if (!paused && !s.over) {
    clock += dt
    if (active) {
      acc += dt * hz
      while (acc >= 1 && !s.over) {
        move()
        acc--
      }
    }
    for (const p of particles) {
      p.life -= dt
      p.x += (p.vx || 0) * dt
      p.y += (p.vy ?? -44) * dt
    }
    particles = particles.filter((p) => p.life > 0)
    draw()
  }
  requestAnimationFrame(frame)
}
window.addEventListener('resize', resize)
resize()
soundLabel()
reset()
requestAnimationFrame(frame)
