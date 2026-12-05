'use strict'
const $ = (q) => document.querySelector(q)
const board = $('#game'),
  c = board.getContext('2d'),
  dialog = $('dialog')
const { W, H, names, perks } = Hunt,
  TAU = Math.PI * 2
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
function get(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('frenzy.' + key)) ?? fallback
  } catch {
    return fallback
  }
}
function put(key, val) {
  try {
    localStorage.setItem('frenzy.' + key, JSON.stringify(val))
  } catch {}
}
const today = () => new Date().toISOString().slice(0, 10)
const fresh = () => Math.floor(Math.random() * 2147483646) + 1
const stats = get('log', {
  level: 1,
  combo: 0,
  fish: 0,
  clears: 0,
  turns: 0,
  species: 0,
})
let previousStats = { ...stats }
let slot
let mode = get('mode', 'free'),
  sound = get('sound', true),
  world,
  s,
  angle = -Math.PI / 2,
  held = null,
  bending = false,
  prior = false,
  prompted = false,
  wait = 0,
  time = 0,
  dirty = true,
  tip = '',
  until = 0,
  screen = ''
if (mode !== 'free' && mode !== today()) mode = today()
let linked = Hunt.challenge(location.search, today())
if (linked) mode = linked.mode
// Cosmetic rewards give long runs and short precision shots separate goals.
const trails = [
  ['foam', 'Sea foam', 'Your original bubble trail', '#9afaff', () => true],
  [
    'sun',
    'Sunburst',
    'Clear a reef in one shot',
    '#ffcf4b',
    () => stats.aces > 0,
  ],
  [
    'aurora',
    'Aurora',
    'Eat ten fish in one shot',
    '#59ffc1',
    () => stats.combo >= 10,
  ],
  [
    'void',
    'Starfield',
    'Grow into a whale',
    '#cb95ff',
    () => stats.species >= 9,
  ],
  [
    'prism',
    'Prism',
    'Finish all five daily reefs',
    '#ff8bbd',
    () => stats.dailyWins > 0,
  ],
]
let trail = get('trail', 'foam')
function wear(id) {
  trail = id
  put('trail', id)
  Juice.trail(id)
}
function unlockTrails() {
  for (const [id, name, , , earned] of trails) {
    if (id === 'foam' || !earned() || stats[id]) continue
    stats[id] = true
    wear(id)
    s.rewards = [...(s.rewards || []), name]
  }
}
const tape = makeRewind(Hunt)
const shared = () => mode.startsWith('shared.')
const daily = () => mode !== 'free' && !shared()
const otherMode = () => (mode === 'free' ? 'Daily reef' : 'Free dive')
const best = () => get('best.' + mode, 0)
const crowns = () => s.fish.filter((f) => f.crown).length
const remaining = () =>
  crowns() + (crowns() === 1 ? ' crown left' : ' crowns left')
function persist() {
  if (!slot.save({ s, angle, bending, prompted, tape: tape.save() })) return
  Object.assign(
    stats,
    mergeLog(get('log', previousStats), previousStats, stats),
  )
  previousStats = { ...stats }
  put('log', stats)
}
function load(restart = false, seed, guided = !stats.lessonsCleared) {
  slot = runSlot('frenzy.run.' + mode)
  const old = restart ? null : slot.read()
  if (!linked) put('mode', mode)
  world = Hunt.create(
    seed ??
      old?.s.seed ??
      linked?.seed ??
      (daily() ? Number(mode.replaceAll('-', '')) : fresh()),
    eventFX,
    old?.s,
    daily(),
    linked?.guided ?? guided,
  )
  tape.restore(old?.tape)
  s = world.s
  angle = old?.angle ?? -Math.PI / 2
  bending = old?.bending ?? false
  prompted = old?.prompted ?? bending
  held = null
  wait = until = 0
  dirty = true
  cacheKey = ''
  Juice.reset()
  closePanel()
  if (!old) persist()
  redraw = true
  if (s.phase === 'pick' || s.phase === 'over') panel(s.phase)
}
function say(text, seconds = 2) {
  tip = text
  until = time + seconds
  dirty = true
}
function eventFX(type, e = {}) {
  dirty = true
  Juice.event(type, e)
  if (type === 'eat') {
    stats.fish++
    stats.combo = Math.max(stats.combo, s.combo)
  }
  if (type === 'grow') stats.species = Math.max(stats.species, s.player.k)
  if (type === 'turn') stats.turns++
  if (type === 'portal') say('Through the portal!', 1)
  if (type === 'mine')
    say(e.blocked ? 'Shield saved the shot!' : 'Spikes stop your shot', 1.6)
  if (type === 'level') {
    s.rewards = []
    tape.clear()
    cacheKey = ''
    angle = -Math.PI / 2
    until = 0
    stats.level = Math.max(stats.level, s.level)
    if (s.portals?.length) say('Purple portals carry you straight through', 4)
    else if (s.guided && s.level === 2)
      say('Aim at the left crown, then rewind', 4)
    else if (s.level === 2) say('Avoid the spikes · Locks open as you grow', 4)
  }
  if (type === 'clear') {
    if (!s.results) s.results = []
    const shots = s.shotsMax - s.shots
    s.results.push(shots)
    if (shots === 1) stats.aces = (stats.aces || 0) + 1
    if (daily() && s.level === 5) stats.dailyWins = (stats.dailyWins || 0) + 1
    if (s.guided && s.level === 2) stats.lessonsCleared = true
    stats.clears++
    say(
      (shots === 1 ? 'One-shot clear!' : 'Reef cleared!') +
        '  +' +
        e.bonus +
        ' bonus',
    )
    wait = 1.05
  }
  if (type === 'over') wait = 0.72
  if (type === 'stop' && !s.combo) say('Try banking off a wall', 1.4)
  if (['eat', 'grow', 'clear'].includes(type)) unlockTrails()
  bankScore(s.score)
}
function bankScore(score) {
  if (score > best()) put('best.' + mode, score)
}
function seek(i) {
  world = Hunt.create(s.seed, eventFX, tape.seek(i))
  s = world.s
  cacheKey = ''
  dirty = true
  until = 0
  Juice.reset()
}
function beginBend() {
  if (tape.max < 0) return
  bending = true
  wait = 0
  closePanel()
  seek(Math.min(tape.index, tape.max))
  persist()
}
function cancelBend() {
  bending = false
  if (tape.end >= 0) seek(tape.end)
  if (s.phase === 'over') panel('over')
  persist()
}
$('#cancel').onclick = cancelBend
$('#bend').onclick = fire
$('#scrub input').oninput = (e) => {
  const value = +e.target.value
  const mark = tape.junction()
  // A forgiving touch target, without trapping single-step keyboard input.
  const snap =
    mark >= 0 && Math.abs(value - mark) <= 4 && Math.abs(value - tape.index) > 1
  seek(snap ? mark : value)
  if (mark >= 0 && Math.abs(tape.index - mark) <= 5) {
    const target = s.fish.find((f) => f.crown)
    if (target) angle = Math.atan2(target.y - s.player.y, target.x - s.player.x)
  }
  persist()
}
function soundUI() {
  Juice.mute(!sound)
  $('#sound').setAttribute('aria-label', sound ? 'Mute sound' : 'Enable sound')
  $('#sound').innerHTML =
    '<svg viewBox="0 0 24 24" fill="white"><path d="M2 9h5l6-5v16l-6-5H2z"/><path fill="none" stroke="white" stroke-width="2" stroke-linecap="round" d="' +
    (sound ? 'M16 9q3 3 0 6M19 6q6 6 0 12' : 'M16 9l6 6m0-6l-6 6') +
    '"/></svg>'
}
function icon(size) {
  const el = document.createElement('canvas')
  el.width = el.height = size
  return el
}
function ui() {
  dirty = false
  const target = linked?.beat
  $('#scoreLabel').textContent = target
    ? (s.score > target ? 'Beat ✓ ' : 'Beat ') + target.toLocaleString()
    : 'Score'
  $('#scoreLabel').classList.toggle('target', !!target)
  $('#score').textContent = s.score.toLocaleString()
  $('#best').textContent = best().toLocaleString()
  $('#reef').textContent = daily()
    ? 'Daily ' + s.level + '/5'
    : 'Reef ' + s.level
  $('#shots').textContent = s.shots + ' shot' + (s.shots === 1 ? '' : 's')
  $('#shots').style.color = s.shots <= 1 ? '#ffe180' : ''
  $('.daily').textContent = $('#mobileMode').textContent = otherMode()
  $('#growTip').textContent =
    s.player.k === 9 ? 'Eat anything' : 3 - s.growth + ' bites to grow'
  if (s.growth === 2 && s.player.k !== 9)
    $('#growTip').textContent = '1 bite to grow'
  const row = $('#crowns')
  row.replaceChildren()
  row.setAttribute('aria-label', remaining())
  for (let i = 0; i < s.crowns; i++) {
    const el = icon(80)
    Juice.crown(el.getContext('2d'), 40, 40, 58, 0)
    if (i >= crowns()) el.style.opacity = 0.22
    row.append(el)
  }
  const k = s.player.k,
    face = $('#face').getContext('2d')
  face.clearRect(0, 0, 150, 150)
  Art.draw(face, k, 75, 75, 62)
  $('#species').textContent = names[k]
  $('#growth').innerHTML = [0, 1, 2]
    .map((i) => '<i class="' + (i < s.growth ? 'on' : '') + '"></i>')
    .join('')
  $('#food').replaceChildren()
  for (let i = 0; i <= k; i++) {
    const el = icon(96)
    el.title = names[i]
    Art.draw(el.getContext('2d'), i, 48, 48, 40)
    $('#food').append(el)
  }
  const moving = s.phase === 'moving',
    button = $('#turn')
  button.hidden = bending
  $('#scrub').hidden = !bending
  const slider = $('#scrub input')
  slider.max = Math.max(0, tape.max)
  slider.value = tape.index
  const mark = bending || !moving ? tape.junction() : -1
  const marker = $('#timeline i')
  marker.hidden = mark < 0
  if (mark >= 0) {
    const fraction = mark / Math.max(1, tape.max)
    marker.style.left =
      'calc(' + fraction * 100 + '% + ' + (8 - fraction * 16) + 'px)'
  }
  button.textContent = !s.turn
    ? 'Time bend used'
    : moving
      ? 'Freeze & bend!'
      : tape.max >= 0
        ? 'Rewind last shot'
        : 'Time bend · 1 per reef'
  button.className = !s.turn ? 'spent' : moving || tape.max >= 0 ? 'live' : ''
  $('#tip').textContent = guidance(mark, moving)
}
function guidance(mark, moving) {
  if (bending) {
    if (mark >= 0)
      return Math.abs(tape.index - mark) <= 5
        ? 'Aim at the crown or press Go!'
        : 'Slide to the gold mark to turn at the school'
    if (prompted && s.level === 1 && crowns() === 1)
      return 'Aim at the last crown or press Go!'
    return 'Slide to rewind · Aim and release to bend'
  }
  if (mark >= 0 && s.phase === 'aim')
    return 'Missed the turn? Rewind to keep your combo'
  if (time < until) return tip
  if (moving)
    return s.turn
      ? 'Press to turn now or rewind after the shot'
      : 'Keep eating to grow!'
  if (s.guided && s.shots === s.shotsMax) {
    if (s.level === 1) return 'Shoot up through three jellies to grow'
    if (s.level === 2) return 'Aim at the left crown, then rewind'
  }
  return (
    (s.player.k === 9
      ? 'Whale! Eat anything'
      : 'Eat ' + (3 - s.growth) + ' to grow') +
    ' · ' +
    remaining()
  )
}
const symbols = {
  range: '➜',
  shield: '◇',
  bite: '◉',
  sight: '◎',
  ammo: '+2',
  bank: '↗',
  feast: '★',
  surge: '≈',
}
function closePanel() {
  if (dialog.open) dialog.close()
  screen = ''
  dirty = true
}
function action(label, fn, style = '') {
  const b = document.createElement('button')
  b.textContent = label
  b.className = style
  b.onclick = (event) => {
    Juice.unlock()
    return fn(event)
  }
  $('#buttons').append(b)
  return b
}
function switchMode() {
  changeDive(mode === 'free' ? today() : 'free')
}
function changeDive(next) {
  persist()
  mode = next
  if (linked) {
    linked = null
    history.replaceState(null, '', location.pathname)
  }
  load()
}
function panel(kind) {
  if (held !== null) {
    held = null
    bending = prior
  }
  screen = kind
  persist()
  const title = $('#title'),
    copy = $('#copy')
  $('#buttons').replaceChildren()
  copy.replaceChildren()
  if (kind === 'pick' && daily() && s.level === 5) {
    title.textContent = 'Daily dive complete!'
    copy.innerHTML =
      '<div class="record">' +
      s.score.toLocaleString() +
      '</div>' +
      mode +
      ' · All five reefs<p>Shots per reef<br>' +
      s.results.join('  ·  ') +
      '</p>Best chain ' +
      s.bestCombo +
      ' · One-shot clears ' +
      s.results.filter((n) => n === 1).length
    action('Copy result', copyResult, 'primary')
    action('Beat your score', () => load(true, s.seed, s.guided))
    action('Free dive', switchMode)
  } else if (kind === 'pick') {
    title.textContent =
      s.shots === s.shotsMax - 1
        ? 'One-shot clear!'
        : 'Reef ' + s.level + ' cleared!'
    copy.innerHTML =
      '<div class="record">' +
      s.score.toLocaleString() +
      '</div>' +
      s.combo +
      ' in the final chain · +' +
      250 * s.shots +
      ' spare shot bonus<p>Choose a power</p>'
    for (const id of s.choices) {
      const b = action(
        '',
        () => {
          closePanel()
          world.choose(id)
          dirty = true
          persist()
        },
        'choice',
      )
      b.innerHTML =
        '<b>' +
        symbols[id] +
        '</b><span>' +
        perks[id].name +
        '<small>' +
        perks[id].description +
        '</small></span>'
    }
    if (s.shots === s.shotsMax - 1)
      action('Challenge a friend · Copy link', copyResult)
  } else if (kind === 'over') {
    title.textContent = tape.max >= 0 ? 'One last bend!' : 'Out of shots!'
    copy.innerHTML =
      '<div class="record">' +
      s.score.toLocaleString() +
      '</div>Reef ' +
      s.level +
      ' · ' +
      remaining() +
      '<p>Best chain ' +
      s.bestCombo +
      ' · High score ' +
      best().toLocaleString() +
      '</p>'
    if (tape.max >= 0) action('Rewind the last shot', beginBend, 'primary')
    action(
      'Retry this dive',
      () => {
        bankScore(s.score)
        load(true, s.seed, s.guided)
      },
      tape.max >= 0 ? '' : 'primary',
    )
    if (mode === 'free') action('New reefs', () => load(true))
    action('Copy result', copyResult)
    action(otherMode(), switchMode)
    action('Dive log', () => panel('log'))
  } else if (kind === 'help') {
    title.textContent = 'Eat the crowned fish'
    copy.innerHTML =
      '<p>Aim from the glowing fish toward your target. Release to launch. Bank off walls and bigger fish.</p><p>Eat your size or smaller. Every three bites you grow, even mid-shot. Spikes stop you.</p><p><b>Once per reef, bend time.</b> Freeze during a shot or rewind it afterwards. Slide back, aim and release. You lose bites after the split but keep the earlier combo and gain extra distance. Purple portals preserve your direction.</p>Clear all crowns before you run out of shots. Spare shots earn bonus points.<p>← → aim · Shift for precision<br>Space fires or freezes · R rewinds · P pauses</p>'
    action('Got it', closePanel, 'primary')
  } else if (kind === 'log') {
    title.textContent = 'Dive log'
    const heading = document.createElement('p')
    heading.textContent = 'Swim trails'
    copy.append(heading)
    for (const [id, name, goal, color, earned] of trails) {
      const b = document.createElement('button')
      b.className = 'trail'
      b.disabled = !earned()
      b.innerHTML =
        '<i style="background:' +
        color +
        '"></i><span>' +
        name +
        (id === trail ? ' ✓' : '') +
        '<small>' +
        goal +
        '</small></span>'
      b.onclick = () => {
        wear(id)
        panel('log')
      }
      copy.append(b)
    }
    const rows = [
      ['Deepest reef', stats.level],
      ['Longest chain', stats.combo],
      ['Biggest fish', names[stats.species]],
      ['Fish eaten', stats.fish],
      ['Reefs cleared', stats.clears],
      ['One-shot clears', stats.aces || 0],
      ['Shots bent', stats.turns],
      ['Free dive best', get('best.free', 0)],
      ['Daily best', get('best.' + today(), 0)],
    ]
    for (const [key, v] of rows)
      copy.insertAdjacentHTML(
        'beforeend',
        '<div class="entry">' + key + '<b>' + v.toLocaleString() + '</b></div>',
      )
    action(
      'Back',
      s.phase === 'over' ? () => panel('over') : closePanel,
      'primary',
    )
  } else if (kind === 'restart') {
    title.textContent = 'End this dive?'
    copy.textContent = 'Your records will stay in the dive log.'
    action('Keep playing', closePanel, 'primary')
    action('Retry this dive', () => load(true, s.seed, s.guided))
    if (mode === 'free') {
      action('New reefs', () => load(true))
      action('Replay the two lessons', () => {
        stats.turnsAtLesson = stats.turns
        load(true, fresh(), true)
      })
    }
  } else {
    title.textContent = daily()
      ? 'Daily reef · ' + mode
      : shared()
        ? 'Shared dive'
        : 'Free dive'
    copy.textContent = daily()
      ? 'Five reefs, one shared daily seed. Your growth and powers shape the route. Retry as often as you like.'
      : 'Your dive is saved when you switch modes.'
    if (s.perks.length)
      copy.insertAdjacentHTML(
        'beforeend',
        '<p>' +
          [...new Set(s.perks)]
            .map(
              (id) =>
                perks[id].name + ' ×' + s.perks.filter((p) => p === id).length,
            )
            .join(' · ') +
          '</p>',
      )
    action('Resume', closePanel, 'primary')
    action(otherMode(), switchMode)
    action('Copy challenge', copyResult)
    action('Dive log', () => panel('log'))
    action('How to play', () => panel('help'))
    action('Restart', () => panel('restart'))
    action('Play Gulp Classic', () => {
      location.href = 'classic.html'
    })
  }
  if (['pick', 'over', 'menu'].includes(kind)) {
    const target = linked?.beat
    if (target) {
      const result = document.createElement('p')
      result.className = 'prize'
      const margin = s.score - target
      result.textContent =
        margin > 0
          ? 'You beat ' +
            target.toLocaleString() +
            ' by ' +
            margin.toLocaleString() +
            '!'
          : margin === 0
            ? 'Tied at ' + target.toLocaleString() + ' · One more point to win!'
            : (1 - margin).toLocaleString() +
              ' more to beat ' +
              target.toLocaleString()
      copy.prepend(result)
    }
    // Leave an unfinished or archived daily intact across midnight.
    if (daily() && mode !== today())
      action('Play today’s reef', () => changeDive(today()))
  }
  if ((kind === 'pick' || kind === 'over') && s.rewards?.length) {
    const prize = document.createElement('p')
    prize.className = 'prize'
    prize.textContent =
      'Unlocked ' + s.rewards.join(', ') + ' · Change trails in the dive log'
    copy.append(prize)
  }
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  $('#buttons button')?.focus({ preventScroll: true })
}
async function copyResult(event) {
  const button = event.currentTarget
  const link = new URL(Hunt.challengeQuery(s, mode), location.href).href
  const text =
    'Gulp! Frenzy · ' +
    (daily() ? mode : 'Free dive') +
    ' · ' +
    s.score.toLocaleString() +
    ' points · Reef ' +
    s.level +
    ' · ' +
    s.bestCombo +
    ' in one shot' +
    (daily()
      ? ' · ' +
        (s.results?.length || 0) +
        '/5 cleared · Shots ' +
        ((s.results || []).join('/') || '–')
      : '') +
    (s.score ? '\nCan you beat me? ' : '\nPlay the same dive · ') +
    link
  try {
    await navigator.clipboard.writeText(text)
    button.textContent = 'Copied with play link!'
  } catch {
    const input = $('#copy input') || document.createElement('input')
    input.setAttribute('aria-label', 'Copy this challenge')
    input.value = text.replace('\n', ' ')
    button.textContent = 'Select and copy the challenge above'
    $('#copy').append(input)
    input.select()
  }
}
dialog.oncancel = (e) => {
  e.preventDefault()
  if (s.phase === 'over' || s.phase === 'pick') panel(s.phase)
  else closePanel()
}
function open(kind) {
  if (wait > 0) return
  panel(kind)
}
$('#help').onclick = () => open('help')
$('#pause').onclick = () => open('menu')
$('#log').onclick = () => open('log')
$('.daily').onclick = $('#mobileMode').onclick = () => {
  if (!wait && held === null) switchMode()
}
$('#sound').onclick = () => {
  sound = !sound
  put('sound', sound)
  soundUI()
  Juice.unlock()
}
function toggle() {
  if (s.turn && tape.max >= 0) beginBend()
  else
    say(
      s.turn ? 'Launch first, then press during the shot' : 'One bend per reef',
    )
}
$('#turn').onclick = toggle
function fire() {
  Juice.unlock()
  if (dialog.open || wait) return
  if (s.phase === 'aim') {
    bankScore(s.score)
    tape.clear()
    prompted = false
    if (world.launch(angle)) {
      tape.record(s)
      Juice.event('launch', s.player)
    }
  } else if (bending) {
    const end = tape.frames[tape.end]
    if (end) stats.fish = Math.max(0, stats.fish - end.combo + s.combo)
    tape.clear()
    world.redirect(angle)
  }
  bending = false
  until = 0
  dirty = true
  persist()
}
function point(e) {
  const b = board.getBoundingClientRect(),
    dx = ((e.clientX - b.left) * W) / b.width - s.player.x,
    dy = ((e.clientY - b.top) * H) / b.height - s.player.y
  if (Math.hypot(dx, dy) > 6) angle = Math.atan2(dy, dx)
}
board.onpointerdown = (e) => {
  if (
    e.button !== 0 ||
    held !== null ||
    !(s.phase === 'aim' || (s.phase === 'moving' && s.turn))
  )
    return
  Juice.unlock()
  held = e.pointerId
  prior = bending
  board.setPointerCapture(held)
  bending = s.phase === 'moving'
  point(e)
  dirty = true
}
board.onpointermove = (e) => {
  if (
    e.pointerId === held ||
    (held === null &&
      e.pointerType === 'mouse' &&
      (s.phase === 'aim' || (bending && !(s.guided && s.level <= 2))))
  )
    point(e)
}
board.onpointerup = (e) => {
  if (e.pointerId !== held) return
  held = null
  const b = board.getBoundingClientRect()
  if (
    e.clientX < b.left - 12 ||
    e.clientX > b.right + 12 ||
    e.clientY < b.top - 12 ||
    e.clientY > b.bottom + 12
  ) {
    bending = prior
    dirty = true
    return
  }
  point(e)
  fire()
}
board.onlostpointercapture = (e) => {
  if (e.pointerId === held) {
    held = null
    bending = prior
    dirty = true
  }
}
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  if (dialog.open) {
    if (e.code === 'KeyP' && screen === 'menu') closePanel()
    return
  }
  if (e.code === 'Escape' && bending) {
    cancelBend()
    return
  }
  if (e.target.type === 'range' && e.code.startsWith('Arrow')) return
  if (e.code === 'Escape' || e.code === 'KeyP') {
    open('menu')
    return
  }
  if (e.code === 'KeyR' && !wait) {
    if (bending) cancelBend()
    else toggle()
    return
  }
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    board.focus({ preventScroll: true })
    e.preventDefault()
    angle += (e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 0.012 : 0.08)
  }
  if (
    e.code === 'Space' &&
    e.target.tagName === 'BUTTON' &&
    e.target.matches(':focus-visible')
  )
    return
  if (e.code === 'Space') {
    e.preventDefault()
    if (!e.repeat) {
      if (s.phase === 'moving' && !bending) toggle()
      else if (!wait) fire()
    }
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (!dialog.open && !wait) panel('menu')
    persist()
  } else if (
    daily() &&
    mode !== today() &&
    ['menu', 'pick', 'over'].includes(screen)
  ) {
    // A paused tab may have crossed midnight while its menu was open.
    panel(screen)
  }
})
window.addEventListener('pagehide', persist)
let redraw = true
function resize() {
  redraw = true
  Art.sea($('#sea'))
  const scale = (Math.min(3, devicePixelRatio) * board.clientWidth) / W
  board.width = Math.round(W * scale)
  board.height = Math.round(H * scale)
  c.setTransform(board.width / W, 0, 0, board.height / H, 0, 0)
  dirty = true
}
function ring(x, y, r, fill, stroke, width = 2, start = 0, end = TAU) {
  c.beginPath()
  c.arc(x, y, r, start, end)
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
function label(text, x, y, size, color = '#fff') {
  c.font = '900 ' + size + 'px system-ui'
  c.textAlign = 'center'
  c.lineJoin = 'round'
  c.strokeStyle = '#032946'
  c.lineWidth = 5
  c.strokeText(text, x, y)
  c.fillStyle = color
  c.fillText(text, x, y)
}
let cacheKey = '',
  path = []
function guide(p, t) {
  const key = [s.level, s.shots, p.x, p.y, angle, bending].join('/')
  if (key !== cacheKey) {
    path = world.preview(angle)
    cacheKey = key
  }
  for (const q of path)
    for (const f of q.meals || [])
      ring(f.x, f.y, 24, '#86ffcd22', '#a4ffdb', 1.5)
  for (let i = 3; i < path.length; i += 3) {
    const q = path[i]
    ring(q.x, q.y, 3.2, '#fff8b2', '#06374d', 1)
  }
  const a = angle,
    x = p.x + Math.cos(a) * (p.r + 16),
    y = p.y + Math.sin(a) * (p.r + 16)
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.beginPath()
  c.moveTo(9, 0)
  c.lineTo(-6, -9)
  c.lineTo(-3, 0)
  c.lineTo(-6, 9)
  c.closePath()
  c.fillStyle = '#fff699'
  c.fill()
  c.strokeStyle = '#063451'
  c.lineWidth = 2
  c.stroke()
  c.restore()
}
function portal(p, t) {
  c.save()
  c.translate(p.x, p.y)
  c.rotate(t * 1.8)
  ring(0, 0, p.r, '#25104c', '#f8acff', 3)
  for (let j = 0; j < 3; j++) {
    c.rotate(TAU / 3)
    for (let i = 0; i < 22; i++) {
      const a = i * 0.1,
        r = p.r * (1 - i / 24)
      ring(
        Math.cos(a) * r,
        Math.sin(a) * r,
        3 - i * 0.09,
        j === 1 ? '#87fff7' : '#df8aff',
      )
    }
  }
  c.restore()
}
function draw(dt) {
  const t = reduced ? 0 : time,
    p = s.player,
    moving = s.phase === 'moving' && !bending
  c.clearRect(0, 0, W, H)
  for (let i = 0; i < 46; i++) {
    const y = H - ((i * 71 + t * (8 + (i % 8))) % (H + 15))
    ring(
      ((i * 137) % W) + 6 * Math.sin(y / 40),
      y,
      1 + (i % 5),
      '#aaffff0b',
      '#d2ffff26',
      1,
    )
  }
  for (const a of s.portals || []) portal(a, t)
  for (const m of s.mines) Juice.mine(c, m.x, m.y, m.r, t)
  for (const f of s.fish) {
    const edible = f.k <= p.k,
      bob = Math.sin(t * 2 + f.x) * 1.4
    if (f.crown) {
      ring(
        f.x,
        f.y,
        f.r + 6 + Math.sin(t * 4) * 1.5,
        '#ffde4522',
        '#ffe576',
        2.5,
      )
      Juice.crown(c, f.x, f.y - f.r - 14 + bob, 33, t)
    }
    if (!edible) c.globalAlpha = 0.68
    Art.draw(
      c,
      f.k,
      f.x,
      f.y + bob,
      f.r,
      Math.sin(t + f.y) * 0.07,
      (t + f.x * 0.013) % 4.7 < 0.09,
    )
    c.globalAlpha = 1
    if (!edible) {
      const x = f.x + f.r * 0.68,
        y = f.y + f.r * 0.66
      ring(x, y, 9, '#07324d', '#b0d6e4', 1)
      ring(x, y - 2, 3, null, '#d7eafa', 1.7, Math.PI, TAU)
      c.fillStyle = '#d7eafa'
      c.fillRect(x - 4, y - 2, 8, 6)
    }
  }
  if (bending) {
    for (let i = 0; i <= tape.end; i += 3) {
      const q = tape.frames[i].player
      ring(q.x, q.y, 2.6, i <= tape.index ? '#83ffe6aa' : '#ffadd5aa')
    }
  }
  if (s.phase === 'aim' || bending) guide(p, t)
  if (bending) {
    c.strokeStyle = '#89ffdb'
    c.lineWidth = 10
    c.strokeRect(0, 0, W, H)
  }
  const radius = p.r + 6
  ring(p.x, p.y, radius + 4 + Math.sin(t * 4) * 2, '#68ffdf27', '#8effe980', 2)
  if (s.bite) ring(p.x, p.y, p.r + s.bite, '#83fff31a', '#99ffe077', 1)
  if (s.shield) ring(p.x, p.y, radius + 7, '#9ceaff22', '#b4eeff', 3)
  ring(p.x, p.y, radius, '#0d5e73', '#80ffdf', 3)
  Art.draw(c, p.k, p.x, p.y, p.r, moving ? s.dx * 0.22 : 0)
  for (let i = 0; i < 3; i++)
    ring(
      p.x + (i - 1) * 10,
      p.y + radius - 1,
      4,
      i < s.growth ? '#ffdf65' : '#08354b',
      '#fff5c2',
      1,
    )
  if (bending) {
    const end = path[path.length - 1]
    if (end) ring(end.x, end.y, 5, '#fff599', '#073557')
  }
  if (moving)
    ring(
      p.x,
      p.y,
      radius + 5,
      null,
      '#fff695',
      4,
      -Math.PI / 2,
      -Math.PI / 2 + (TAU * s.distance) / s.range,
    )
  if (!daily() && s.phase === 'aim' && s.level === 1 && s.shots === s.shotsMax)
    label('YOU', p.x, p.y + 54, 16, '#8dffdf')
  Juice.draw(c, dt, p, moving, reduced)
  if (s.phase === 'moving' && s.combo > 1)
    label('×' + s.combo + ' chain', W / 2, 32, 22, '#ffe069')
  if (s.phase === 'pick' && wait > 0 && s.shots === s.shotsMax - 1) {
    const size = reduced ? 36 : 36 + 6 * Math.max(0, (wait - 0.8) * 4)
    label('ONE SHOT!', W / 2, H / 2, size, '#ffe069')
    label(s.combo + ' in the chain', W / 2, H / 2 + 35, 22)
  }
  if (bending) {
    const mark = tape.junction()
    if (mark >= 0 && Math.abs(tape.index - mark) > 5) {
      const target = tape.frames[mark].player
      ring(target.x, target.y, 29, '#ffdb5822', '#ffdb58', 3)
      label('Turn here', target.x, target.y + 54, 18, '#ffdb58')
    }
    label('Time frozen · Aim again', W / 2, H - 22, 18, '#90ffdf')
  }
}
const themes = [
  '#078ca2',
  '#3a64ab',
  '#7550ac',
  '#098e82',
  '#a34e83',
  '#2c538f',
]
let last = 0,
  acc = 0
function frame(now) {
  const delta = Math.min(0.055, (now - last) / 1000)
  last = now
  if (!dialog.open) {
    time += delta
    if (until && time >= until) {
      until = 0
      dirty = true
    }
    if (wait > 0) {
      wait = Math.max(0, wait - delta)
      if (!wait) panel(s.phase)
    }
    if (s.phase === 'moving' && !bending) {
      acc += delta * 120
      while (acc >= 1 && s.phase === 'moving' && !bending) {
        world.step()
        tape.record(s)
        acc--
        // Teach the signature move at the instant the first crown is eaten.
        if (
          s.guided &&
          s.level === 1 &&
          s.turn &&
          s.phase === 'moving' &&
          crowns() === 1 &&
          !prompted &&
          stats.turns === (stats.turnsAtLesson || 0)
        ) {
          prompted = true
          bending = true
          dirty = true
          const f = s.fish.find((f) => f.crown)
          angle = Math.atan2(f.y - s.player.y, f.x - s.player.x)
        }
      }
      if (s.phase !== 'moving' || bending) {
        acc = 0
        persist()
      }
    }
  }
  if (dirty) {
    ui()
    $('#tank').style.background =
      'linear-gradient(155deg,' +
      themes[(s.level - 1) % themes.length] +
      'e8,#05234af7)'
    $('#sea').style.filter =
      'hue-rotate(' + [0, 18, 46, -19, 71, 12][(s.level - 1) % 6] + 'deg)'
  }
  if (!dialog.open || redraw) draw(delta)
  redraw = false
  requestAnimationFrame(frame)
}

window.addEventListener('resize', resize)
resize()
soundUI()
Juice.trail(trail)
load()
followRun(() => slot)
requestAnimationFrame(frame)
