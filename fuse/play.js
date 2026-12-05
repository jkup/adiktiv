'use strict'
const $ = (q) => document.querySelector(q),
  canvas = $('canvas'),
  c = canvas.getContext('2d')
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
function get(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('fuse.' + key)) ?? fallback
  } catch {
    return fallback
  }
}
function save(key, v) {
  try {
    localStorage.setItem('fuse.' + key, JSON.stringify(v))
  } catch {}
}
let level = get('level', 1),
  best = get('best', 0),
  sound = get('sound', true),
  audio
let board,
  taps,
  historyStack,
  focus,
  guide,
  queue = [],
  wave,
  started,
  chain = 0,
  raf = 0,
  held = null
const X = (i) => (i % 5) * 100 + 50,
  Y = (i) => Math.floor(i / 5) * 100 + 50
function tone(hz, len = 0.16) {
  if (!sound || !window.AudioContext) return
  if (!audio) audio = new AudioContext()
  if (audio.state === 'suspended') audio.resume()
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime
  o.type = 'triangle'
  o.frequency.setValueAtTime(hz, t)
  o.frequency.exponentialRampToValueAtTime(hz * 1.04, t + 0.06)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.14, t + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(audio.destination)
  o.start(t)
  o.stop(t + len)
}
function restart() {
  const next = Circuit.level(level)
  board = next.board
  taps = next.taps
  historyStack = []
  queue = []
  wave = null
  chain = 0
  guide = Circuit.lesson(level)?.guide ?? -1
  focus = -1
  save('level', level)
  update()
}
function update(message) {
  const won = !board.some(Boolean) && !wave
  $('#level').textContent = String(level).padStart(2, '0')
  const budget = taps + historyStack.length
  $('#goal').textContent = won ? 'Every battery popped!' :
    'Clear every battery in ' + budget + ' tap' + (budget === 1 ? '' : 's')
  $('#lesson').textContent = won
    ? 'Longest chain so far ×' + best
    : Circuit.lesson(level)?.text ||
      'Tap any battery to pop it. The number counts sparks needed to pop it in a chain.'
  $('#taps').textContent = taps
  $('#best').textContent = best
  $('#sound').textContent = sound ? 'Sound on' : 'Sound off'
  $('#undo').disabled = !historyStack.length || !!wave
  $('#hint').disabled = !taps || !!wave
  $('#next').hidden = !won
  $('#status').textContent =
    message ||
    (won
      ? 'Circuit cleared! Last chain ×' + chain
      : !taps
        ? 'Still live! Undo or try again.'
        : guide >= 0
          ? 'Follow the lightning bolt.'
          : 'Aim along rows and columns.')
  draw()
}
function trigger(i) {
  if (!board[i] || !taps || wave) return
  historyStack.push({ board, taps, chain })
  guide = -1
  taps--
  focus = -1
  chain = 0
  queue = Circuit.fire(board, i)
  advance(performance.now())
}
function advance(now) {
  wave = queue.shift()
  started = now
  if (!wave) {
    if (!board.some(Boolean)) {
      tone(1046, 0.45)
      $('#next').hidden = false
      $('#next').focus({ preventScroll: true })
    }
    update()
    return
  }
  chain += wave.burst.length
  if (chain > best) {
    best = chain
    save('best', best)
  }
  tone(196 * 2 ** ([0, 4, 7, 12, 16, 19, 24][Math.min(6, chain - 1)] / 12))
  update('Chain ×' + chain)
}
function rect(x, y, w, h, r, color) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = color
  c.fill()
}
function bolt(a, b, t, bright) {
  const dx = X(b) - X(a),
    dy = Y(b) - Y(a),
    d = Math.hypot(dx, dy)
  c.save()
  c.translate(X(a), Y(a))
  c.rotate(Math.atan2(dy, dx))
  c.beginPath()
  c.moveTo(0, 0)
  for (let i = 1; i < (d * t) / 9; i++)
    c.lineTo(
      i * 9,
      bright ? Math.sin(i * 432.9 + a + Math.floor(t * 7)) * 8 : 0,
    )
  c.lineTo(d * t, 0)
  c.lineJoin = 'round'
  if (bright) {
    c.strokeStyle = '#ff9211'
    c.lineWidth = 9
    c.stroke()
    c.strokeStyle = '#fffdbb'
    c.lineWidth = 4
  } else {
    c.strokeStyle = '#fff36e'
    c.lineWidth = 3
    c.setLineDash([5, 5])
  }
  c.stroke()
  c.restore()
}
function tile(i, n, hot) {
  const x = X(i),
    y = Y(i),
    colors = ['', '#ffe064', '#ff9239', '#ed5940']
  if (hot) rect(x - 47, y - 47, 94, 94, 15, '#fffbd5')
  rect(x - 40, y - 39, 80, 83, 10, '#5a2d18')
  rect(x - 40, y - 40, 80, 76, 10, colors[n])
  rect(x - 31, y - 35, 62, 3, 2, '#fff6c480')
  c.fillStyle = '#2e2118'
  c.font = '1000 42px system-ui'
  c.textAlign = 'center'
  c.fillText(n, x, y + 10)
  for (let j = 0; j < n; j++)
    rect(x - 6 + (j - (n - 1) / 2) * 17, y + 19, 12, 6, 2, '#422614')
  for (const s of [-1, 1]) rect(x + s * 34 - 2, y - 4, 4, 9, 1, '#48261480')
}
function draw(now = performance.now()) {
  cancelAnimationFrame(raf)
  const duration = level <= 3 ? 580 : level <= 8 ? 340 : Math.max(155, 255 - chain * 5)
  const t = Math.max(0, (now - started) / duration) || 0
  if (wave && t >= 1) {
    board = wave.after
    advance(now)
    return
  }
  c.setTransform(2, 0, 0, 2, 0, 0)
  c.clearRect(0, 0, 500, 500)
  const aim = board[focus] ? focus : guide
  const targets = !wave && board[aim] ? Circuit.targets(board, aim) : []
  for (let i = 0; i < 25; i++) {
    const x = X(i),
      y = Y(i)
    rect(x - 43, y - 43, 86, 86, 11, '#0b0d10')
    rect(x - 39, y - 39, 78, 78, 9, '#202329')
    rect(x - 11, y - 2, 22, 4, 2, '#373c41')
    rect(x - 2, y - 11, 4, 22, 2, '#373c41')
  }
  for (const b of targets) bolt(aim, b, 1, false)
  if (wave)
    for (const [a, b] of wave.beams)
      bolt(a, b, reduced ? 1 : Math.min(1, t * 1.5), true)
  board.forEach((n, i) => {
    if (!n || wave?.burst.includes(i)) return
    tile(i, n, i === aim || targets.includes(i))
  })
  if (board[guide] && !wave) {
    const x = X(guide),
      y = Y(guide)
    c.strokeStyle = '#fffbd5'
    c.lineWidth = 6
    c.strokeRect(x - 46, y - 46, 92, 92)
    c.fillStyle = '#392814'
    c.beginPath()
    c.moveTo(x + 18, y - 26)
    c.lineTo(x + 32, y - 26)
    c.lineTo(x + 24, y - 14)
    c.lineTo(x + 31, y - 14)
    c.lineTo(x + 13, y + 4)
    c.lineTo(x + 19, y - 10)
    c.lineTo(x + 12, y - 10)
    c.fill()
  }
  if (wave) {
    for (const i of wave.burst) {
      const x = X(i),
        y = Y(i)
      c.save()
      c.globalAlpha = 1 - t
      c.strokeStyle = '#ffcb33'
      c.lineWidth = 6
      c.beginPath()
      c.arc(x, y, reduced ? 26 : 8 + t * 48, 0, Math.PI * 2)
      c.stroke()
      if (!reduced)
        for (let j = 0; j < 13; j++) {
          const angle = i + j * 2.4,
            d = (37 + j * 4) * t
          rect(
            x + d * Math.cos(angle),
            y + d * Math.sin(angle),
            5,
            5,
            1,
            j % 2 ? '#fffbd5' : '#ffa317',
          )
        }
      c.restore()
    }
    raf = requestAnimationFrame(draw)
  }
}
function at(e) {
  const r = canvas.getBoundingClientRect(),
    x = Math.floor(((e.clientX - r.left) * 5) / r.width),
    y = Math.floor(((e.clientY - r.top) * 5) / r.height)
  return x < 0 || x >= 5 || y < 0 || y >= 5 ? -1 : y * 5 + x
}
canvas.onpointerdown = (e) => {
  if (e.button || wave || held !== null) return
  held = e.pointerId
  canvas.setPointerCapture(held)
  focus = at(e)
  draw()
}
canvas.onpointermove = (e) => {
  if (!wave && (held === e.pointerId || e.pointerType === 'mouse')) {
    focus = at(e)
    draw()
  }
}
canvas.onpointerup = (e) => {
  if (held === e.pointerId) {
    held = null
    trigger(at(e))
  }
}
canvas.onlostpointercapture = () => {
  held = null
}
canvas.onpointerleave = () => {
  if (held === null && !wave) {
    focus = -1
    draw()
  }
}
canvas.onkeydown = (e) => {
  if (wave) return
  const dirs = { ArrowUp: -5, ArrowDown: 5, ArrowLeft: -1, ArrowRight: 1 }
  if (e.key in dirs) {
    e.preventDefault()
    const d = dirs[e.key]
    if (!board[focus]) focus = board[guide] ? guide : board.findIndex(Boolean)
    else
      for (let n = 1; n <= 25; n++) {
        const i = (focus + d * n + 125) % 25
        if (board[i]) {
          focus = i
          break
        }
      }
    draw()
  }
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    trigger(board[focus] ? focus : board[guide] ? guide : board.findIndex(Boolean))
  }
}
canvas.onfocus = () => {
  if (!board[focus] && !wave) {
    focus = board[guide] ? guide : board.findIndex(Boolean)
    draw()
  }
}
$('#sound').onclick = () => {
  sound = !sound
  save('sound', sound)
  tone(440)
  update($('#status').textContent)
}
$('#retry').onclick = restart
$('#next').onclick = () => {
  level++
  restart()
  canvas.focus({ preventScroll: true })
}
$('#undo').onclick = () => {
  const old = historyStack.pop()
  board = old.board
  taps = old.taps
  chain = old.chain
  guide = historyStack.length ? -1 : Circuit.lesson(level)?.guide ?? -1
  focus = -1
  update()
}
$('#hint').onclick = () => {
  const path = Circuit.solve(board, taps)
  if (path) {
    guide = focus = path[0]
    update('Try the battery marked with a bolt.')
  } else update('No clear from here. Undo a tap.')
}
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
  if (e.code === 'KeyR') restart()
  if (e.code === 'KeyU' && !$('#undo').disabled && $('#next').hidden)
    $('#undo').click()
  if (e.code === 'KeyH' && !$('#hint').disabled && $('#next').hidden)
    $('#hint').click()
})
restart()
