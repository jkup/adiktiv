'use strict'
const $ = (s) => document.querySelector(s)
const { W, H, line, dt, capacity, radii, names, clamp } = Reef
const canvas = $('#game'),
  ctx = canvas.getContext('2d'),
  dialog = $('dialog')
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem('gulp.' + key)) ?? fallback
  } catch {
    return fallback
  }
}
function save(key, value) {
  try {
    localStorage.setItem('gulp.' + key, JSON.stringify(value))
  } catch {}
}
let best = read('best', 0),
  sound = read('sound', true),
  audio,
  aim = 260,
  held = null,
  played = false,
  swapped = read('swapped', false),
  nextCheck = 0
let world = Reef.create(Math.random, eventFX),
  s = world.s,
  particles = [],
  toastUntil = 0,
  swirl = -10,
  dirty = true
const slot = runSlot('gulp.run')
followRun(() => slot)
const saved = slot.read()
if (saved?.fish && saved.version === 1) {
  Object.assign(s, saved)
  played = true
}
function persist() {
  slot.save(played ? { ...s, version: 1 } : null)
}
function initAudio() {
  if (!sound || !window.AudioContext) return
  if (!audio) audio = new AudioContext()
  if (audio.state === 'suspended') audio.resume()
}
function note(hz, end, duration = 0.15, delay = 0, volume = 0.09) {
  if (!sound || !audio) return
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime + delay
  o.frequency.setValueAtTime(hz, t)
  o.frequency.exponentialRampToValueAtTime(end, t + duration * 0.75)
  g.gain.setValueAtTime(0.001, t)
  g.gain.exponentialRampToValueAtTime(volume, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.001, t + duration)
  o.connect(g).connect(audio.destination)
  o.start(t)
  o.stop(t + duration)
}
function toast(message) {
  $('#toast').textContent = message
  toastUntil = s.time + 1.3
}
function eventFX(type, e) {
  dirty = true
  if (type === 'over') {
    held = null
    note(330, 82, 0.65)
    persist()
    modal('over')
    return
  }
  if (type === 'stir') {
    swirl = s.time
    note(80, 680, 0.6)
    toast('Whirlpool!')
    return
  }
  const { x, y, k, points, chain } = e
  best = Math.max(best, read('best', 0), s.score)
  save('best', best)
  const pitch =
    261.63 * 2 ** ([0, 3, 5, 7, 10, 12, 15, 17][Math.min(chain - 1, 7)] / 12)
  note(pitch * 0.55, pitch, 0.19)
  note(pitch * 1.5, pitch * 1.51, 0.22, 0.06, 0.05)
  if (k === 10 || k === 9) {
    toast(k === 10 ? 'Whale pair cleared!' : 'You made a whale!')
    note(523, 1046, 0.55, 0.2)
  } else if (chain >= 2) toast(chain + ' in a row!')
  particles.push({ x, y, life: 0.84, text: '+' + points, vx: 0, vy: -96 })
  for (let i = 0; i < 19; i++) {
    const a = Math.random() * Math.PI * 2,
      v = 50 + Math.random() * 210
    particles.push({
      x,
      y,
      life: 0.35 + Math.random() * 0.32,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      r: 2 + Math.random() * 6,
      color: i % 2 ? Art.colors[k % 10] : null,
    })
  }
}
for (const [k, name] of names.entries()) {
  const li = document.createElement('li')
  li.innerHTML =
    '<canvas width="112" height="112"></canvas><span>' + name + '</span>'
  Art.draw(li.firstChild.getContext('2d'), k, 56, 56, 47)
  $('ol').append(li)
}
const requested = new URL(location.href).searchParams.get('beat')
const target = /^[1-9]\d{0,8}$/.test(requested) ? Number(requested) : 0
const shareScore = $('#shareScore')
shareScore.onclick = async () => {
  const url = new URL(location.pathname, location.href)
  url.searchParams.set('beat', s.score)
  const title = 'Gulp! Classic'
  const text =
    'I scored ' +
    s.score.toLocaleString() +
    ' in ' +
    title +
    '. Can you beat me?'
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url: url.href })
      return
    } catch (error) {
      if (error.name === 'AbortError') return
    }
  }
  const message = text + ' ' + url.href
  try {
    await navigator.clipboard.writeText(message)
    shareScore.textContent = 'Challenge copied!'
  } catch {
    window.prompt('Copy your challenge', message)
  }
}
function ui() {
  if (target)
    $('#goal').textContent =
      (s.score > target ? 'Beat ✓ ' : 'Beat ') + target.toLocaleString()
  $('#score').textContent = s.score.toLocaleString()
  $('#best').textContent = best.toLocaleString()
  $('#hint').hidden = played
  $('ol')
    .querySelectorAll('li')
    .forEach((li, i) => li.classList.toggle('biggest', i === s.highest))
  $('#next').setAttribute(
    'aria-label',
    'Swap ' + names[s.current] + ' with next ' + names[s.next],
  )
  nextCheck = 0
  const n = $('#next canvas').getContext('2d')
  n.clearRect(0, 0, 100, 100)
  Art.draw(n, s.next, 50, 50, 42)
  $('.fill').style.transform = 'scaleX(' + s.charge / capacity + ')'
  $('#stir').classList.toggle('ready', s.charge === capacity)
  $('#stirLabel').textContent =
    s.charge === capacity ? 'Stir the tank' : 'Whirlpool'
  $('#stir').title = 'Mix the fish and reset the danger timer'
  $('small').textContent =
    s.charge === capacity ? 'Ready!' : s.charge + ' / ' + capacity
  $('#sound').setAttribute('aria-label', sound ? 'Mute sound' : 'Enable sound')
  $('#sound').innerHTML =
    '<svg viewBox="0 0 24 24" fill="white"><path d="M2 9h5l6-5v16l-6-5H2z"/><path fill="none" stroke="white" stroke-width="2" stroke-linecap="round" d="' +
    (sound ? 'M16 9q3 3 0 6M19 6q6 6 0 12' : 'M16 9l6 6m0-6l-6 6') +
    '"/></svg>'
  dirty = false
}
function modal(mode) {
  held = null
  const over = mode === 'over',
    help = mode === 'help',
    confirm = mode === 'confirm'
  $('dialog h2').textContent = over
    ? 'Tank full!'
    : help
      ? 'How to play'
      : confirm
        ? 'Start over?'
        : 'Paused'
  $('#copy').innerHTML = over
    ? '<b>' +
      s.score.toLocaleString() +
      ' points</b><p>Biggest catch · ' +
      names[s.highest] +
      '</p>' +
      s.drops +
      ' drops · Longest chain ' +
      s.longest +
      '<p>Best · ' +
      best.toLocaleString() +
      '</p>'
    : help
      ? 'Drag to aim and release to drop. Tap Swap to trade the next two drops for free. Two matching creatures become the next one in the food chain.<p>Merge quickly for up to 8× points. Every 12 merges, use Whirlpool to stir the tank.</p>Keep the pile below the dashed line. Two seconds above it ends your run. Match two whales to clear them and keep playing.<p>← → aim · Space drops · S swaps · W stirs · P pauses</p>'
      : confirm
        ? 'This will end your current run. Your best score stays.'
        : 'Your run is saved on this device.'
  $('#primary').textContent = over
    ? 'Play again'
    : confirm
      ? 'Keep playing'
      : help
        ? 'Got it'
        : 'Resume'
  $('#primary').value = over ? 'new' : 'resume'
  shareScore.hidden = help || confirm || !s.score
  shareScore.textContent = 'Share score'
  if (target && !help && !confirm) {
    const result = document.createElement('p')
    result.textContent =
      (s.score > target
        ? 'You beat '
        : s.score === target
          ? 'You tied '
          : 'Score to beat · ') + target.toLocaleString()
    $('#copy').append(result)
  }
  $('#restart').hidden = over || help
  $('#restart').value = confirm ? 'new' : 'restart'
  dialog.returnValue = ''
  dialog.showModal()
}
dialog.addEventListener('cancel', (e) => {
  if (s.over) e.preventDefault()
})
dialog.onclose = () => {
  if (dialog.returnValue === 'restart') {
    modal('confirm')
    return
  }
  if (dialog.returnValue === 'new') {
    world = Reef.create(Math.random, eventFX)
    s = world.s
    particles = []
    played = false
    aim = 260
    toastUntil = 0
    swirl = -10
    checkpoint = 0
    dirty = true
    persist()
  }
  initAudio()
}
$('#pause').onclick = () => modal('pause')
$('#help').onclick = () => modal('help')
$('#sound').onclick = () => {
  sound = !sound
  save('sound', sound)
  initAudio()
  note(440, 660)
  dirty = true
}
function stir() {
  initAudio()
  if (!world.stir()) toast('Merge ' + (capacity - s.charge) + ' more to stir')
  persist()
}
$('#stir').onclick = stir
function swap() {
  initAudio()
  if (world.swap()) {
    swapped = true
    save('swapped', true)
    note(420, 620, 0.11)
    dirty = true
    persist()
  } else toast('Both are ' + names[s.current] + '!')
}
$('#next').onclick = swap
function drop() {
  initAudio()
  if (world.drop(aim)) {
    played = true
    dirty = true
    note(320, 115, 0.12, 0, 0.045)
    persist()
  }
}
function point(e) {
  const b = canvas.getBoundingClientRect()
  aim = clamp(((e.clientX - b.left) * W) / b.width, 0, W)
}
canvas.onpointerdown = (e) => {
  if (held !== null || e.button !== 0) return
  initAudio()
  held = e.pointerId
  canvas.setPointerCapture(held)
  point(e)
}
canvas.onpointermove = (e) => {
  if (
    e.pointerId === held ||
    (held === null &&
      e.pointerType === 'mouse' &&
      e.clientY >
        canvas.getBoundingClientRect().top + (canvas.clientHeight * line) / H)
  )
    point(e)
}
canvas.onpointerup = (e) => {
  if (held === e.pointerId) {
    point(e)
    held = null
    drop()
  }
}
canvas.onlostpointercapture = (e) => {
  if (e.pointerId === held) held = null
}
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  if (dialog.open) {
    if (e.code === 'KeyP' && !s.over) dialog.close()
    return
  }
  if (['ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault()
    aim = clamp(
      aim + (e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 5 : 16),
      0,
      W,
    )
  }
  if (
    e.code === 'Space' &&
    e.target.tagName === 'BUTTON' &&
    e.target.matches(':focus-visible')
  )
    return
  if (e.code === 'Space') {
    e.preventDefault()
    if (!e.repeat) drop()
  }
  if (e.repeat) return
  if (e.code === 'KeyS') swap()
  if (e.code === 'KeyW') stir()
  if (e.code === 'KeyP' || e.code === 'Escape') modal('pause')
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    persist()
    if (played && !dialog.open) modal('pause')
  }
})
window.addEventListener('pagehide', persist)
function resize() {
  dirty = true
  Art.sea($('#sea'))
  const scale = (Math.min(3, devicePixelRatio) * canvas.clientWidth) / W
  canvas.width = Math.round(W * scale)
  canvas.height = Math.round(H * scale)
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)
}
window.addEventListener('resize', resize)
resize()
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
function circle(x, y, r, fill, stroke) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.6
    ctx.stroke()
  }
}
function render() {
  ctx.clearRect(0, 0, W, H)
  const t = s.time,
    nearLine = s.fish.some((p) => p.age > 0.65 && p.y - p.r < line + 75),
    danger = s.fish.reduce((n, p) => Math.max(n, p.danger), 0)
  for (let i = 0; i < 34; i++) {
    const y = H - ((i * 73 + (reduced ? 0 : t) * (7 + (i % 8))) % (H + 20)),
      x = ((i * 137) % W) + 5 * Math.sin(y / 40)
    circle(x, y, 1 + (i % 5), '#bfffff0b', '#bfffff25')
  }
  if (danger) {
    ctx.fillStyle = '#fe506d44'
    ctx.fillRect(0, 0, W, line)
  }
  ctx.strokeStyle = danger ? '#ff6475' : nearLine ? '#ffe376' : '#ccfbff99'
  ctx.lineWidth = 2
  ctx.setLineDash([7, 8])
  ctx.beginPath()
  ctx.moveTo(4, line)
  ctx.lineTo(W - 4, line)
  ctx.stroke()
  ctx.setLineDash([])
  if (danger) {
    ctx.fillStyle = '#ff6475'
    ctx.fillRect(0, line - 4, (W * danger) / 2, 5)
  }
  const { r, x, y, match } = Reef.landing(s.fish, s.current, aim)
  if (t >= nextCheck) {
    nextCheck = t + 0.25
    const suggest =
      played &&
      !swapped &&
      s.next !== s.current &&
      t > s.ready &&
      !Reef.canMatch(s.fish, s.current) &&
      Reef.canMatch(s.fish, s.next)
    $('#next').classList.toggle('suggest', suggest)
    $('#next span').textContent = suggest ? 'Free swap' : 'Swap ⇄'
  }
  for (let dy = 53 + r + 9; dy < y - r; dy += 14) circle(x, dy, 2, '#e6ffffaa')
  if (y > line)
    circle(
      x,
      y,
      r - 1,
      match ? '#ffed7533' : '#ffffff0d',
      match ? '#ffed75' : '#d7ffff70',
    )
  if (match) circle(match.x, match.y, match.r + 2, '#ffed7522', '#ffed75')
  // Keep the drop visible at either wall. Move the preview only when the aim approaches its edge.
  if (x + r > W - 105) $('#next').classList.add('left')
  else if (x - r < 105 || x <= 260) $('#next').classList.remove('left')
  if (!nearLine && t - s.last < 1.35) {
    ctx.save()
    ctx.translate(157, 102)
    ctx.fillStyle = '#ffdf73'
    ctx.fillRect(20, 20, 76 * (1 - (t - s.last) / 1.35), 4)
    ctx.font = '900 21px system-ui'
    ctx.textAlign = 'left'
    ctx.fillText('×' + Math.min(s.chain + 1, 8) + ' next', 20, 50)
    ctx.restore()
  }
  if (!reduced && t - swirl < 0.85) {
    const a = (t - swirl) / 0.85
    ctx.globalAlpha = 1 - a
    ctx.strokeStyle = '#a5ffff'
    ctx.lineWidth = 4
    for (let i = 0; i < 14; i++) {
      const theta = a * 6 + i * 2.4
      ctx.beginPath()
      ctx.ellipse(
        W / 2,
        H - 50 - i * 23,
        60 + i * 10,
        22 + i * 2,
        0,
        theta,
        theta + 1.9,
      )
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
  ctx.globalAlpha = t < s.ready ? 0.35 : 1
  Art.draw(ctx, s.current, x, 53 + (reduced ? 0 : 2 * Math.sin(t * 3)), r)
  ctx.globalAlpha = 1
  for (const p of s.fish) {
    const scale = reduced
      ? 1
      : 1 + 0.14 * Math.sin(p.age * 26) * Math.exp(-p.age * 7)
    if (p.danger) circle(p.x, p.y, p.r, '#ff667755', '#ff8080')
    Art.draw(
      ctx,
      p.k,
      p.x,
      p.y,
      p.r * scale,
      p.tilt,
      (t + p.x * 0.013 + p.k) % 4.3 < 0.11,
    )
  }
  if (nearLine) {
    const warning = danger
      ? 'Clear the line · ' + Math.max(0, 2 - danger).toFixed(1) + 's'
      : 'Keep below this line'
    ctx.save()
    ctx.font = '900 17px system-ui'
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 6
    ctx.strokeStyle = '#032946'
    ctx.fillStyle = danger ? '#ffbec3' : '#ffe376'
    const side = x < W / 2 ? W - 105 : 105
    ctx.strokeText(warning, side, line + 25)
    ctx.fillText(warning, side, line + 25)
    ctx.restore()
  }
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life * 3, 0, 1)
    if (p.text) {
      ctx.textAlign = 'center'
      ctx.font = '900 29px system-ui'
      ctx.lineWidth = 6
      ctx.strokeStyle = '#063359'
      ctx.fillStyle = '#fff8b6'
      ctx.strokeText(p.text, p.x, p.y)
      ctx.fillText(p.text, p.x, p.y)
    } else if (!reduced)
      circle(p.x, p.y, p.r, p.color, p.color ? null : '#bffaff')
  }
  ctx.globalAlpha = 1
  $('#toast').hidden = t >= toastUntil
}
let last = 0,
  acc = 0,
  checkpoint = 0
function frame(now) {
  const delta = Math.min(0.08, (now - last) / 1000)
  last = now
  if (dialog.open && !dirty) {
    requestAnimationFrame(frame)
    return
  }
  if (!dialog.open) {
    acc += delta
    while (acc >= dt) {
      world.step()
      acc -= dt
    }
    for (const p of particles) {
      p.life -= delta
      p.x += p.vx * delta
      p.y += p.vy * delta
    }
    particles = particles.filter((p) => p.life > 0)
    if (
      played &&
      s.time - checkpoint > 2 &&
      s.time - Math.max(s.ready, s.last, swirl) < 8
    ) {
      persist()
      checkpoint = s.time
    }
  }
  if (dirty) ui()
  render()
  requestAnimationFrame(frame)
}
ui()
render()
if (s.over) modal('over')
requestAnimationFrame(frame)
