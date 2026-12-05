const $ = (q) => document.querySelector(q)
const { money } = Vault
const entryURL = new URL(location.href)
if (entryURL.searchParams.get('run') === 'today') {
  entryURL.searchParams.set('run', new Date().toISOString().slice(0, 10))
  history.replaceState(history.state, '', entryURL)
}
const requested = entryURL.searchParams.get('run') || ''
const challenge = /^(?:[gr][0-9a-z]{1,15}|\d{4}-\d{2}-\d{2})$/.test(requested)
  ? requested
  : ''
const daily = challenge.includes('-')
const target =
  challenge && /^\d{1,6}$/.test(entryURL.searchParams.get('beat'))
    ? Number(entryURL.searchParams.get('beat'))
    : null
const bestKey = daily ? 'vault.daily.' + challenge : 'vault.best'
function newSeed() {
  return (
    (learned ? 'r' : 'g') + Math.floor(Math.random() * 2 ** 32).toString(36)
  )
}

let s = Vault.fresh(),
  best = 0,
  learned = false
try {
  learned = !!localStorage.getItem('vault.learned')
} catch {}
let seed, moves, saved
const saveKey = 'vault.moves.v1.' + (challenge || 'random')

// Store only choices. Replaying the fixed dice reconstructs even an unpicked
// roll, without trusting balances or display strings from local storage.
function apply(state, key, move) {
  if (move === 'bank') return Vault.bank(state)
  if (move === 'roll') {
    if (state.phase === 'between') Vault.next(state)
    return Vault.rollChallenge(state, key)
  }
  return Vault.pick(state, move)
}
function load(raw) {
  saved = raw
  try {
    const game = JSON.parse(raw)
    if (
      game &&
      (challenge
        ? game.seed === challenge
        : /^[gr][0-9a-z]{1,15}$/.test(game.seed)) &&
      Array.isArray(game.moves) &&
      game.moves.length <= 60
    ) {
      const state = Vault.fresh()
      Vault.rollChallenge(state, game.seed)
      if (
        game.moves.every((move) => apply(state, game.seed, move)) &&
        state.phase !== 'done'
      ) {
        s = state
        seed = game.seed
        moves = game.moves
        return
      }
    }
  } catch {}
  s = Vault.fresh()
  seed = challenge || newSeed()
  moves = []
  Vault.rollChallenge(s, seed)
}
function readSave() {
  try {
    return localStorage.getItem(saveKey)
  } catch {
    return saved
  }
}
function refresh() {
  if (s.phase === 'done') return false
  const raw = readSave()
  if (raw === saved) return false
  load(raw)
  draw()
  return true
}
function play(move) {
  // Never apply a click meant for stale dice after another tab has advanced.
  if (refresh() || !apply(s, seed, move)) return false
  moves.push(move)
  try {
    const raw = s.phase === 'done' ? null : JSON.stringify({ seed, moves })
    if (raw) localStorage.setItem(saveKey, raw)
    else localStorage.removeItem(saveKey)
    saved = raw
  } catch {}
  draw(move === 'roll')
  return true
}
$('#mode').href = challenge ? location.pathname : '?run=today'
$('#mode').textContent = challenge ? 'Random game' : 'Daily heist'
if (challenge) {
  $('header p').textContent =
    (daily ? 'Daily heist · ' + challenge : 'Friend challenge') +
    ' · Five vaults, same dice for everyone'
}
const dice = [...document.querySelectorAll('#dice button')]
const faces = [1, 2, 3, 4, 5, 6]
const pips = [
  [],
  [5],
  [1, 9],
  [1, 5, 9],
  [1, 3, 7, 9],
  [1, 3, 5, 7, 9],
  [1, 3, 4, 6, 7, 9],
]
function die(n) {
  const dots = pips[n].map((j) => {
    const row = 1 + Math.floor((j - 1) / 3)
    const col = 1 + ((j - 1) % 3)
    return '<b style="grid-area:' + row + '/' + col + '"></b>'
  })
  return '<span class="die">' + dots.join('') + '</span>'
}
function showDice(toss) {
  dice.forEach((b, i) => {
    const n = s.dice[i]
    const gain = Vault.prize(s, n)
    const bonuses = []
    if (s.used.includes(7 - n)) bonuses.push('Sum of 7 bonus')
    if (s.dice[0] === s.dice[1]) bonuses.push('Doubles')
    const label = gain ? 'Take ' + money(gain) : '× Locked'
    const bonus = gain ? bonuses.join(' · ') : ''
    b.disabled = !gain
    b.className = (!gain ? 'red ' : '') + (toss ? 'toss' : '')
    b.setAttribute('aria-label', 'Die ' + n + ', ' + label + ' ' + bonus)
    b.innerHTML =
      die(n) +
      '<span class="take">' +
      label +
      '</span><small>' +
      bonus +
      '</small>'
  })
}
function showRisk() {
  const risk = Vault.risk(s)
  const count = s.used.length
  const next = faces.filter((n) => !s.used.includes(n))
  const rewards = next.map((n) => Vault.payout(s, n))
  const job = Vault.contract(s)
  const loss = s.cash + (job && job.expires ? 0 : Vault.bonus(s))
  $('#risk').textContent = risk + '% chance of losing ' + money(loss)
  $('#odds').classList.toggle('high', count >= 4)
  $('.meter div').style.width = risk + '%'
  $('#upside').textContent =
    count === 5
      ? 'Roll a ' +
        next[0] +
        ' to sweep and bank at least ' +
        money(2 * (s.cash + rewards[0]) + Vault.bonus(s)) +
        '!'
      : 'Safe roll adds ' +
        money(Math.min(...rewards)) +
        ' to ' +
        money(2 * Math.max(...rewards)) +
        '.'
}
function draw(toss = false) {
  try {
    best = Math.max(best, Number(localStorage.getItem(bestKey)) || 0)
  } catch {}
  if (s.bank > best) {
    best = s.bank
    try {
      localStorage.setItem(bestKey, String(best))
    } catch {}
  }
  const picking = s.phase === 'pick'
  const ready = s.phase === 'ready'
  const done = s.phase === 'done'
  const closed = done || s.phase === 'between'
  const busted = s.busted
  $('#room').textContent = s.room + ' / 5'
  $('#banked').textContent = money(s.bank)
  $('#recordLabel').textContent = target === null ? 'Best' : 'To beat'
  $('#best').textContent = money(target ?? best)
  $('#banked').classList.toggle('ahead', target !== null && s.bank > target)
  $('#bagLabel').textContent = done
    ? 'Final haul'
    : closed
      ? 'Banked so far'
      : 'In your bag'
  $('#cash').textContent = money(closed ? s.bank : s.cash)
  const job = Vault.contract(s)
  $('#job').hidden = closed || !job
  if (job) {
    $('#job').classList.toggle('earned', job.met)
    $('#job').textContent = job.met
      ? '✓ ' +
        money(job.value) +
        ' bonus ' +
        (job.expires ? 'only if you bank now!' : 'when you bank')
      : job.goal + ' for +' + money(job.value)
  }
  $('#share').hidden = !done
  $('#share').textContent = 'Copy same-dice challenge'
  $('#copy').hidden = true
  $('#receipt').hidden = !done
  if (done) {
    $('#receipt').innerHTML = s.hauls
      .map(
        (haul, i) =>
          '<li>Vault ' +
          (i + 1) +
          '<b>' +
          (haul ? money(haul) : 'Alarm') +
          '</b></li>',
      )
      .join('')
  }
  $('#status').textContent = s.message
  $('#status').classList.toggle('loss', busted)
  $('#dice').hidden = !(picking || busted)
  if (picking || busted) showDice(toss)
  $('#odds').hidden = !ready
  if (ready) showRisk()
  $('#danger').hidden = $('#locks').hidden = closed
  $('#danger').textContent = s.used.length
    ? 'Red numbers this vault'
    : 'No red numbers yet'
  $('#locks').innerHTML = faces
    .map((n) =>
      s.used.includes(n)
        ? '<span class="red">' + n + '×</span>'
        : '<span>' + n + '</span>',
    )
    .join('')
  $('#hint').textContent = closed
    ? done
      ? 'Five vaults complete. Can you beat your haul?'
      : 'Fresh dice next vault. Your bank stays safe.'
    : !s.used.length
      ? 'The number you take turns red. Roll two reds later and you lose your bag.'
      : s.used.length === 1
        ? 'Only a ' +
          s.used[0] +
          ' and a ' +
          s.used[0] +
          ' together lose the bag. Your bank is safe.'
        : 'Any two red dice lose the bag. Your bank is safe.'
  if (target !== null) {
    const lead = s.bank - target
    if (done) {
      $('#hint').textContent =
        lead > 0
          ? 'You won by ' + money(lead) + '! Send your score back.'
          : lead === 0
            ? 'A tie! Try the same dice to break it.'
            : money(-lead) + ' short of a tie. Try the same dice again.'
    } else if (lead > 0) {
      $('#hint').textContent =
        'Target beaten! You’re ahead by ' + money(lead) + '.'
    } else if (ready && lead + s.cash + Vault.bonus(s) > 0) {
      $('#hint').textContent = 'Bank now to beat the target.'
    } else if (closed) {
      $('#hint').textContent =
        lead === 0
          ? 'Tied! Bank any amount to take the lead.'
          : 'Bank more than ' + money(-lead) + ' to take the lead.'
    }
  }
  $('#actions').hidden = picking
  $('#roll').disabled = picking
  $('#roll').innerHTML = done
    ? challenge
      ? 'Retry same dice'
      : 'Play again'
    : closed
      ? 'Next vault →'
      : 'Roll again<small>' +
        (job && job.met && job.expires
          ? 'Give up ' + money(job.value) + ' bonus'
          : s.used.length === 5
            ? 'Go for the sweep'
            : '×' + (s.used.length + 1) + ' payout') +
        '</small>'
  $('#bank').hidden = $('#bank').disabled = !ready
  $('#bank').innerHTML =
    'Keep ' + money(s.cash + Vault.bonus(s)) + '<small>Bank and leave</small>'
}
function pulse(el) {
  if (el.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    el.animate(
      [
        { transform: 'scale(1.14)', filter: 'brightness(1.8)' },
        { transform: 'scale(1)', filter: 'brightness(1)' },
      ],
      { duration: 350 },
    )
}
dice.forEach((b, i) => {
  b.onclick = () => {
    if (!learned) {
      learned = true
      try {
        localStorage.setItem('vault.learned', '1')
      } catch {}
    }
    const n = s.dice[i]
    if (!play(n)) return
    pulse($('#cash'))
    pulse($('#locks').children[n - 1])
  }
})
$('#roll').onclick = () => {
  if (s.phase === 'done') {
    load(readSave())
    draw(true)
    return
  }
  play('roll')
}
$('#bank').onclick = () => {
  if (play('bank')) pulse($('#banked'))
}
$('#help').onclick = () => $('dialog').showModal()
document.addEventListener('keydown', (e) => {
  if ($('dialog').open || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.code === 'Space') {
    if (e.target.matches('button:enabled, textarea')) return
    e.preventDefault()
    $('#roll').click()
  }
  if (e.code === 'KeyB') $('#bank').click()
  if (e.key === '1' || e.key === '2') dice[+e.key - 1].click()
})
$('#share').onclick = async () => {
  const url = new URL(location.pathname, location.href)
  url.searchParams.set('run', seed)
  url.searchParams.set('beat', s.bank)
  const text =
    'I banked ' +
    money(s.bank) +
    ' in Vault Zero. Beat me with the same dice! ' +
    url.href
  try {
    await navigator.clipboard.writeText(text)
    $('#share').textContent = 'Challenge copied!'
  } catch {
    const box = $('#copy')
    box.value = text
    box.hidden = false
    box.focus()
    box.select()
  }
}
load(readSave())
draw(!moves.length)
window.addEventListener('pageshow', refresh)
window.addEventListener('storage', refresh)
