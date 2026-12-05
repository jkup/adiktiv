'use strict'
const $ = (s) => document.querySelector(s)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('fuse.' + key)) ?? fallback
  } catch {
    return fallback
  }
}
function save(key, value) {
  try {
    localStorage.setItem('fuse.' + key, JSON.stringify(value))
  } catch {}
}

// The new puzzles have different solutions. Keep old battery saves intact.
let level = read('lights.level', 1)
let unlocked = Math.max(level, read('lights.unlocked', 1))
// Keep every previously unlocked circuit identical, including the one
// the player was working on. Newly unlocked boards use the richer layouts.
const legacyThrough = read('lights.legacyThrough', unlocked)
save('lights.legacyThrough', legacyThrough)
const stars = new Set(read('lights.stars', []))
// A friend can try any shared board without changing their own campaign.
const params = new URL(location.href).searchParams
const requested = params.get('board')
const challenge =
  /^\d+$/.test(requested) && Number.isSafeInteger(+requested) && +requested > 0
if (challenge) {
  level = +requested
  $('#picker').hidden = true
  $('#home').hidden = false
  $('#next').textContent = 'My boards →'
  $('#stars').title = 'Shared challenge'
}
const legacy = () =>
  level > 10 && (challenge ? +params.get('v') === 1 : level <= legacyThrough)
let sound = read('sound', true),
  audio
let puzzle, moves, lit, guide, assisted, playing, frame, replaying
let lamps, wires
const bulb = `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round">
  <path class="glass" d="M18 32c0-6-7-7-7-15a13 13 0 0 1 26 0c0 8-7 9-7 15Z"/>
  <path d="M19 37h10m-8 5h6m-3-11v-9l-4-4m4 4 4-4"/>
  <path class="rays" d="M2 17h3m38 0h3M5 5l3 3m32 0 3-3M5 29l3-3m32 0 3 3"/>
</svg>`
function tone(step, finish = false) {
  if (!audio || !sound) return
  const t = audio.currentTime
  const o = audio.createOscillator(),
    g = audio.createGain()
  o.frequency.value =
    262 * 2 ** ((finish ? 24 : [0, 4, 7, 9, 12, 16, 19, 21][step % 8]) / 12)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(0.09, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + (finish ? 0.8 : 0.38))
  o.connect(g).connect(audio.destination)
  o.start(t)
  o.stop(t + 0.85)
}
function unlockAudio() {
  if (sound && window.AudioContext) {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume()
  }
}
function picker() {
  if (challenge) return
  const select = $('#boards')
  select.replaceChildren()
  for (let n = 1; n <= unlocked; n++)
    select.add(new Option((stars.has(n) ? '★ ' : '') + 'Board ' + n, n))
  select.value = level
}
const col = (i) => i % 5,
  row = (i) => Math.floor(i / 5)
const direction = (a, b) =>
  row(a) === row(b) ? (b > a ? 'right' : 'left') : b > a ? 'down' : 'up'
function mount() {
  const { nodes, edges } = puzzle
  // Center sparse lessons and keep every arrow visible between the lamps.
  const extent = (fn) => [
    Math.min(...nodes.map(fn)),
    Math.max(...nodes.map(fn)),
  ]
  const [l, r] = extent(col),
    [t, b] = extent(row)
  const span = Math.max(r - l, b - t)
  const wideGap = edges.every(
    ([a, b]) => Math.abs(col(a) - col(b)) + Math.abs(row(a) - row(b)) >= 2,
  )
  const scale = Math.min(140, (wideGap ? 350 : 394) / span)
  const x = (i) => 250 + (col(i) - (l + r) / 2) * scale
  const y = (i) => 250 + (row(i) - (t + b) / 2) * scale
  const width = wideGap ? 25 : 19.5
  $('#lamps').replaceChildren()
  lamps = new Map(
    nodes.map((i) => {
      const el = document.createElement('button')
      el.innerHTML = bulb
      el.style.left = x(i) / 5 + '%'
      el.style.top = y(i) / 5 + '%'
      el.style.width = width + '%'
      el.className = 'lamp'
      el.classList.toggle('low', y(i) > 380)
      el.classList.toggle('crowded', level > 2)
      el.onclick = () => tap(i)
      el.onkeydown = (e) => navigate(e, i)
      $('#lamps').append(el)
      return [i, el]
    }),
  )
  $('#wires').innerHTML = edges
    .map(([a, b]) => {
      const dx = x(b) - x(a),
        dy = y(b) - y(a),
        d = Math.hypot(dx, dy)
      return `<g transform="translate(${x(a)} ${y(a)}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})">
      <path class="track" d="M0 0H${d}"/>
      <path class="current" d="M0 0H${d}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
      <path class="arrow" transform="translate(${d / 2} 0)" d="M-10 -15L13 0 -10 15Z"/>
      <circle class="spark" r="9" visibility="hidden"/>
    </g>`
    })
    .join('')
  wires = edges.map(([a, b], k) => {
    const el = $('#wires').children[k]
    return {
      a,
      b,
      el,
      line: el.children[1],
      spark: el.children[3],
      length: Math.hypot(x(a) - x(b), y(a) - y(b)),
    }
  })
}
function charge(w, t) {
  w.line.setAttribute('stroke-dashoffset', 1 - t)
  w.el.classList.toggle('live', t >= 0.5)
  w.spark.setAttribute('visibility', t > 0 && t < 1 ? 'visible' : 'hidden')
  w.spark.setAttribute('cx', t * w.length)
}
function paint() {
  for (const [i, el] of lamps) {
    const on = lit.has(i)
    el.classList.toggle('on', on)
    el.classList.toggle('guided', i === guide && !playing && !on)
    el.setAttribute(
      'aria-disabled',
      String(on || playing || moves.length >= puzzle.taps),
    )
    const dirs = puzzle.edges
      .filter(([a]) => a === i)
      .map(
        ([, b]) =>
          direction(i, b) +
          ' to row ' +
          (row(b) + 1) +
          ', column ' +
          (col(b) + 1),
      )
    el.setAttribute(
      'aria-label',
      `Row ${row(i) + 1}, column ${col(i) + 1}, ${on ? 'lit' : 'dark'}. ${dirs.length ? 'Arrows ' + dirs.join(', ') : 'No outgoing arrows'}${i === guide ? '. Suggested start' : ''}`,
    )
  }
  for (const w of wires) charge(w, lit.has(w.a) ? 1 : 0)
}
function update(note) {
  const left = puzzle.taps - moves.length,
    dark = puzzle.nodes.length - lit.size
  const won = !playing && dark === 0,
    stuck = !playing && !won && !left
  $('.board').classList.toggle('won', won)
  $('#level').textContent = String(level).padStart(2, '0')
  $('#stars').textContent = challenge ? 'Board ' + level : '★ ' + stars.size
  $('#taps').textContent = won
    ? 'Complete'
    : left + ' tap' + (left === 1 ? '' : 's') + ' left'
  if (won) {
    $('#goal').textContent = challenge ? 'Challenge complete!' : 'All lit up!'
    const retry = challenge
      ? 'Try again without a hint.'
      : 'Try again without a hint to earn a star.'
    $('#lesson').textContent = assisted
      ? retry
      : (challenge ? '' : '★ ') + 'Board ' + level + ' solved without a hint.'
  } else {
    $('#goal').textContent =
      'Light them all in ' +
      puzzle.taps +
      ' tap' +
      (puzzle.taps === 1 ? '' : 's')
    $('#lesson').textContent = puzzle.text
  }
  $('#sound').textContent = sound ? 'Sound on' : 'Sound off'
  $('#undo').hidden = $('#hint').hidden = won
  $('#retry').hidden = won && !assisted
  $('#retry').textContent = won ? 'Retry' : 'Restart'
  $('#undo').disabled = !moves.length || playing
  $('#undo').classList.toggle('primary', stuck)
  $('#hint').disabled = !left || playing
  $('#next').hidden = !won
  $('#replay').hidden = !won
  if (!note) {
    if (won)
      note =
        lit.size +
        ' lights · ' +
        moves.length +
        ' tap' +
        (moves.length === 1 ? '' : 's')
    else if (stuck) note = missedStart(dark)
    else if (moves.length)
      note = dark + ' still dark. Tap another starting light.'
    else if (challenge)
      note = 'Shared challenge · Can you solve it without a hint?'
    else if (level <= 2) note = 'Try any light. You can always undo.'
    else note = 'Power follows every arrow. Undo is free.'
  }
  $('#status').textContent = note
}
function missedStart(dark) {
  const last = moves[moves.length - 1].i
  if (!puzzle.edges.some(([from]) => from === last))
    return 'No arrows lead out of that light. Undo and start farther back.'
  if (puzzle.edges.some(([a, b]) => !lit.has(a) && lit.has(b)))
    return 'Power can’t go backwards. Undo and start on the dark side of an arrow.'
  return dark + ' still dark. Undo and try a different starting light.'
}
function restart() {
  cancelAnimationFrame(frame)
  playing = replaying = assisted = false
  puzzle = Circuit.level(level, legacy())
  moves = []
  lit = new Set()
  guide = puzzle.guide
  if (!challenge) save('lights.level', level)
  picker()
  mount()
  paint()
  update()
}
function tap(i) {
  if (playing || lit.has(i) || moves.length >= puzzle.taps) return
  unlockAudio()
  moves.push({ i, before: [...lit] })
  run([i], false)
}
function run(starts, replay) {
  playing = true
  replaying = replay
  guide = -1
  if (replay) lit.clear()
  paint()
  let step = 0,
    waves = []
  function advance(now) {
    if (!waves.length && starts.length)
      waves = Circuit.fire(puzzle, [...lit], starts.shift())
    if (!waves.length) {
      playing = false
      replaying = false
      const won = lit.size === puzzle.nodes.length
      if (won) {
        if (!challenge) {
          unlocked = Math.max(unlocked, level + 1)
          if (!assisted) stars.add(level)
          save('lights.unlocked', unlocked)
          save('lights.stars', [...stars])
          picker()
        }
        tone(0, true)
      }
      paint()
      update()
      if (won) $('#next').focus({ preventScroll: true })
      else if (moves.length === puzzle.taps)
        $('#undo').focus({ preventScroll: true })
      return
    }
    const { burst } = waves.shift()
    for (const i of burst) lit.add(i)
    tone(step++)
    paint()
    const active = wires.filter((w) => burst.includes(w.a))
    const count = lit.size + ' / ' + puzzle.nodes.length + ' lit'
    update((replaying ? 'Replay · ' : '') + count)
    // Every outgoing wire carries power, even when it loops back to a lit bulb.
    // A lit bulb never fires twice. Hold the first few chains long enough to read.
    const duration = !active.length
      ? 210
      : level <= 4
        ? 690
        : level <= 10
          ? 410
          : Math.max(150, 320 - step * 14)
    function tick(time) {
      const t = Math.min(1, Math.max(0, (time - now) / duration))
      for (const w of active)
        charge(w, reduced.matches ? (t >= 0.5 ? 1 : 0) : t)
      if (t >= 1) advance(time)
      else frame = requestAnimationFrame(tick)
    }
    tick(now)
  }
  advance(performance.now())
}
function navigate(e, i) {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key))
    return
  e.preventDefault()
  const dir = e.key.slice(5).toLowerCase()
  const horizontal = dir === 'left' || dir === 'right',
    sign = dir === 'left' || dir === 'up' ? -1 : 1
  let nearest,
    best = Infinity
  for (const j of puzzle.nodes) {
    const dx = col(j) - col(i),
      dy = row(j) - row(i)
    const [along, across] = horizontal ? [dx, dy] : [dy, dx]
    const cost = Math.abs(along) + 6 * Math.abs(across)
    if (along * sign > 0 && cost < best) {
      nearest = j
      best = cost
    }
  }
  lamps.get(nearest)?.focus()
}
$('#share').onclick = async () => {
  const url = new URL('./', location.href)
  url.searchParams.set('board', level)
  if (legacy()) url.searchParams.set('v', 1)
  const taps = puzzle.taps + (puzzle.taps === 1 ? ' tap' : ' taps')
  const text =
    'Fusebox · Board ' +
    level +
    '. Can you light every bulb in ' +
    taps +
    ' without a hint?'
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Fusebox', text, url: url.href })
      return
    } catch (err) {
      if (err.name === 'AbortError') return
    }
  }
  const message = text + '\n' + url.href
  try {
    await navigator.clipboard.writeText(message)
    $('#status').textContent = 'Challenge copied! Send it to a friend.'
  } catch {
    window.prompt('Copy this challenge', message)
  }
}
function focusBoard() {
  lamps.get(guide >= 0 ? guide : puzzle.nodes[0]).focus({ preventScroll: true })
}
$('#boards').onchange = (e) => {
  level = Number(e.target.value)
  restart()
}
$('#sound').onclick = () => {
  sound = !sound
  save('sound', sound)
  unlockAudio()
  tone(0)
  $('#sound').textContent = sound ? 'Sound on' : 'Sound off'
}
$('#retry').onclick = () => {
  restart()
  focusBoard()
}
$('#next').onclick = () => {
  if (playing || lit.size !== puzzle.nodes.length) return
  if (challenge) {
    location.assign('./')
    return
  }
  level++
  restart()
  focusBoard()
}
$('#replay').onclick = () => {
  if (!playing)
    run(
      moves.map((m) => m.i),
      true,
    )
}
$('#undo').onclick = () => {
  if (playing || !moves.length) return
  const last = moves.pop()
  lit = new Set(last.before)
  guide = moves.length ? -1 : puzzle.guide
  paint()
  update()
  lamps.get(last.i).focus({ preventScroll: true })
}
$('#hint').onclick = () => {
  if (playing) return
  const path = Circuit.solve(puzzle, [...lit])
  if (path.length > puzzle.taps - moves.length) {
    update(
      'Undo a tap first. These lights need more starts than you have left.',
    )
    return
  }
  if (!path.length) return
  assisted = true
  guide = path[0]
  paint()
  const n = Circuit.fire(puzzle, [...lit], guide).reduce(
    (sum, w) => sum + w.burst.length,
    0,
  )
  update(
    'The outlined light reaches ' +
      n +
      ' light' +
      (n === 1 ? '' : 's') +
      '. Follow its arrows.',
  )
  lamps.get(guide).focus({ preventScroll: true })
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
  const key = e.key.toLowerCase()
  if (key === 'r') {
    restart()
    focusBoard()
  }
  if (key === 'u' && !$('#undo').disabled && !$('#undo').hidden)
    $('#undo').click()
  if (key === 'h' && !$('#hint').disabled && !$('#hint').hidden)
    $('#hint').click()
})
restart()
