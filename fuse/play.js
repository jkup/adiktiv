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
  unlocked = Math.max(level, get('unlocked', 1)),
  stars = new Set(get('stars', [])),
  assisted = false,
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
  held = null,
  pressedAt = 0,
  preview = -1,
  feedback = ''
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
function refreshPicker() {
  const list = $('#boards')
  list.replaceChildren()
  for (let i = 1; i <= unlocked; i++) {
    const label =
      (stars.has(i) ? '★ ' : '') +
      'Board ' +
      i +
      (i === 1 ? ' · Learn to play' : i === unlocked ? ' · Latest' : '')
    list.add(new Option(label, i))
  }
  list.value = level
}
$('#boards').onchange = (event) => {
  level = Number(event.target.value)
  restart()
}
function restart() {
  assisted = false
  refreshPicker()
  const next = Circuit.level(level)
  board = next.board
  taps = next.taps
  historyStack = []
  queue = []
  wave = null
  chain = 0
  held = null
  preview = -1
  guide = Circuit.lesson(level)?.guide ?? -1
  focus = -1
  save('unlocked', unlocked)
  save('level', level)
  update()
}
function update(message) {
  const won = !board.some(Boolean) && !wave
  $('#level').textContent = String(level).padStart(2, '0')
  const budget = taps + historyStack.length
  $('#goal').textContent = won
    ? 'Every battery popped!'
    : 'Clear every battery in ' + budget + ' tap' + (budget === 1 ? '' : 's')
  $('#lesson').textContent = won
    ? assisted
      ? 'Replay without Hint or Undo to earn a star.'
      : 'You earned a star by clearing this board without Hint or Undo.'
    : Circuit.lesson(level)?.text ||
      'Tap any battery to pop it. The number counts sparks needed to pop it in a chain.'
  $('#taps').textContent = taps
  $('#stars').textContent = '★ ' + stars.size
  $('#sound').textContent = sound ? 'Sound on' : 'Sound off'
  $('#undo').disabled = !historyStack.length || !!wave
  $('#hint').disabled = !taps || !!wave
  $('#next').hidden = !won
  $('#again').hidden = !won || !assisted
  feedback =
    message ||
    (won
      ? 'Best chain across all boards ×' + best
      : !taps
        ? 'Still live! Undo or try again.'
        : guide >= 0
          ? 'Follow the lightning bolt.'
          : 'Tap to pop. Hold and release to preview sparks.')
  draw()
}
function trigger(i) {
  if (!board[i] || !taps || wave) return
  preview = -1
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
      unlocked = Math.max(unlocked, level + 1)
      save('unlocked', unlocked)
      if (!assisted) {
        stars.add(level)
        save('stars', [...stars])
      }
      refreshPicker()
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
  const hit = wave.beams.map(([, i]) => i)
  const doubled = hit.find((i, k) => hit.indexOf(i) !== k && board[i] === 2)
  const note =
    doubled !== undefined
      ? 'Two sparks pop the 2!'
      : hit.some((i) => board[i] === 2 && wave.after[i] === 1)
        ? 'One spark turns a 2 into a 1.'
        : ''
  update('Chain ×' + chain + (note ? ' · ' + note : ''))
}
function rect(x, y, w, h, r, color) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = color
  c.fill()
}
function bolt(a, b, t) {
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
      reduced ? 0 : Math.sin(i * 432.9 + a + Math.floor(t * 7)) * 8,
    )
  c.lineTo(d * t, 0)
  c.lineJoin = 'round'
  c.strokeStyle = '#ff9211'
  c.lineWidth = 9
  c.stroke()
  c.strokeStyle = '#fffdbb'
  c.lineWidth = 4
  c.stroke()
  c.restore()
}
// Draw over the gap, even when two batteries sit right next to one another.
function arrow(a, b) {
  const dx = X(b) - X(a),
    dy = Y(b) - Y(a)
  const end = Math.hypot(dx, dy) - 32
  c.save()
  c.translate(X(a), Y(a))
  c.rotate(Math.atan2(dy, dx))
  c.beginPath()
  c.moveTo(34, -4)
  c.lineTo(end - 16, -4)
  c.lineTo(end - 16, -14)
  c.lineTo(end, 0)
  c.lineTo(end - 16, 14)
  c.lineTo(end - 16, 4)
  c.lineTo(34, 4)
  c.closePath()
  c.lineJoin = 'round'
  c.strokeStyle = '#181c22'
  c.lineWidth = 7
  c.stroke()
  c.fillStyle = '#7affde'
  c.fill()
  c.restore()
}
function badge(i, text) {
  const x = X(i),
    y = Y(i)
  rect(x - 31, y + 12, 62, 28, 6, '#12332e')
  c.fillStyle = '#95ffdf'
  c.font = '900 20px system-ui'
  c.textAlign = 'center'
  c.fillText(text, x, y + 33)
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
function clearBadge() {
  c.save()
  rect(53, 98, 394, 338, 30, '#17191fee')
  c.translate(250, 196)
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2
    const radius = i % 2 ? 34 : 70
    c.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
  }
  c.closePath()
  c.fillStyle = assisted ? '#7affde' : '#ffce42'
  c.shadowColor = c.fillStyle
  c.shadowBlur = 28
  if (assisted) {
    c.strokeStyle = c.fillStyle
    c.lineWidth = 4
    c.stroke()
  } else c.fill()
  c.shadowBlur = 0
  c.textAlign = 'center'
  c.font = 'italic 1000 44px system-ui'
  c.fillText('BOARD CLEAR', 0, 118)
  c.fillStyle = '#fff7df'
  c.font = '700 24px system-ui'
  const chains = [...historyStack.slice(1).map((move) => move.chain), chain]
  c.fillText('Chains   ' + chains.map((n) => '×' + n).join('   +   '), 0, 159)
  c.fillStyle = '#ffcd55'
  c.fillText('Tap for board ' + (level + 1) + ' →', 0, 206)
  c.restore()
}
function draw(now = performance.now()) {
  cancelAnimationFrame(raf)
  const duration =
    level <= 3 ? 580 : level <= 8 ? 340 : Math.max(155, 255 - chain * 5)
  const t = Math.max(0, (now - started) / duration) || 0
  if (wave && t >= 1) {
    board = wave.after
    advance(now)
    return
  }
  c.setTransform(2, 0, 0, 2, 0, 0)
  c.clearRect(0, 0, 500, 500)
  const aim = !taps
    ? -1
    : board[preview]
      ? preview
      : board[focus]
        ? focus
        : guide
  const targets = !wave && board[aim] ? Circuit.targets(board, aim) : []
  for (let i = 0; i < 25; i++) {
    const x = X(i),
      y = Y(i)
    rect(x - 43, y - 43, 86, 86, 11, '#0b0d10')
    rect(x - 39, y - 39, 78, 78, 9, '#202329')
    rect(x - 11, y - 2, 22, 4, 2, '#373c41')
    rect(x - 2, y - 11, 4, 22, 2, '#373c41')
  }
  const status =
    board[preview] && !wave
      ? (targets.length ? 'First sparks shown. ' : 'No neighbors in line. ') +
        'Tap again to pop.'
      : feedback
  if ($('#status').textContent !== status) $('#status').textContent = status
  const description =
    board[aim] && !wave
      ? ' Row ' +
        (Math.floor(aim / 5) + 1) +
        ', column ' +
        ((aim % 5) + 1) +
        ', battery ' +
        board[aim] +
        ', sends ' +
        targets.length +
        ' sparks.'
      : ''
  canvas.setAttribute(
    'aria-label',
    'Battery grid. Arrow keys to aim, Space to pop.' + description,
  )
  if (wave)
    for (const [a, b] of wave.beams)
      bolt(a, b, reduced ? 1 : Math.min(1, t * 1.5))
  board.forEach((n, i) => {
    if (!n || wave?.burst.includes(i)) return
    tile(i, n, i === aim)
  })
  if (!wave && !board.some(Boolean)) clearBadge()
  for (const i of targets) {
    arrow(aim, i)
    badge(i, board[i] === 1 ? 'POP' : '→ ' + (board[i] - 1))
  }
  if (board[guide] && !wave) {
    const x = X(guide) + 29,
      y = Y(guide) - 28
    rect(x - 17, y - 18, 34, 36, 10, '#191917')
    c.fillStyle = '#ffda40'
    c.beginPath()
    c.moveTo(x - 3, y - 13)
    c.lineTo(x + 10, y - 13)
    c.lineTo(x + 2, y - 2)
    c.lineTo(x + 10, y - 2)
    c.lineTo(x - 7, y + 14)
    c.lineTo(x - 2, y + 2)
    c.lineTo(x - 10, y + 2)
    c.fill()
  }
  if (wave && (t >= 0.55 || reduced))
    for (const i of new Set(wave.beams.map(([, target]) => target)))
      badge(i, wave.after[i] ? '→ ' + wave.after[i] : 'POP')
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
canvas.onclick = () => {
  if (!$('#next').hidden) $('#next').click()
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointerdown = (e) => {
  if (e.button || wave || !taps || held !== null) return
  pressedAt = performance.now()
  preview = -1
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
    focus = at(e)
    // A long press is a free inspection, including after lifting the finger.
    if (board[focus] && performance.now() - pressedAt >= 275) {
      preview = focus
      draw()
    } else if (board[focus]) trigger(focus)
    else draw()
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
  if (!$('#next').hidden && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault()
    $('#next').click()
    return
  }
  if (wave || !taps) return
  if (e.key === 'Escape') {
    preview = focus = -1
    draw()
  }
  const dirs = { ArrowUp: -5, ArrowDown: 5, ArrowLeft: -1, ArrowRight: 1 }
  if (e.key in dirs) {
    e.preventDefault()
    const d = dirs[e.key]
    if (board[preview]) focus = preview
    preview = -1
    if (!board[focus]) focus = board[guide] ? guide : board.findIndex(Boolean)
    else {
      // Prefer a straight line, then the nearest battery in that direction.
      // This also reaches disconnected islands on sparse boards.
      const cost = (i) => {
        const dx = X(i) - X(focus),
          dy = Y(i) - Y(focus)
        const [along, across] = Math.abs(d) === 1 ? [dx, dy] : [dy, dx]
        return along * d > 0 && board[i]
          ? Math.abs(along) + 6 * Math.abs(across)
          : Infinity
      }
      const nearest = board
        .map((_, i) => i)
        .sort((a, b) => cost(a) - cost(b))[0]
      if (Number.isFinite(cost(nearest))) focus = nearest
    }
    draw()
  }
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    trigger(
      board[preview]
        ? preview
        : board[focus]
          ? focus
          : board[guide]
            ? guide
            : board.findIndex(Boolean),
    )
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
  update(feedback)
}
$('#retry').onclick = restart
$('#again').onclick = restart
$('#next').onclick = () => {
  level++
  restart()
  canvas.focus({ preventScroll: true })
}
$('#undo').onclick = () => {
  assisted = true
  preview = -1
  const old = historyStack.pop()
  board = old.board
  taps = old.taps
  chain = old.chain
  guide = historyStack.length ? -1 : (Circuit.lesson(level)?.guide ?? -1)
  focus = -1
  update()
}
$('#hint').onclick = () => {
  assisted = true
  preview = -1
  const path = Circuit.solve(board, taps)
  if (path) {
    guide = focus = path[0]
    const waves = Circuit.fire(board, guide)
    const left = waves[waves.length - 1].after.filter(Boolean).length
    const popped = board.filter(Boolean).length - left
    update(
      left
        ? 'The bolt pops ' +
            popped +
            ', leaving ' +
            left +
            ' for your next move.'
        : 'The bolt starts a chain that clears all ' + popped + '.',
    )
  } else update('No clear from here. Undo a tap.')
}
document.addEventListener('keydown', (e) => {
  if (
    e.target === $('#boards') ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.repeat
  )
    return
  if (e.code === 'KeyR') restart()
  if (e.code === 'KeyU' && !$('#undo').disabled && $('#next').hidden)
    $('#undo').click()
  if (e.code === 'KeyH' && !$('#hint').disabled && $('#next').hidden)
    $('#hint').click()
})
restart()
