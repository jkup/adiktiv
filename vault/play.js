const $ = (q) => document.querySelector(q)
const { money } = Vault
const requested = new URLSearchParams(location.search).get('run') || ''
const challenge = /^(?:[gr][0-9a-z]{1,15}|\d{4}-\d{2}-\d{2})$/.test(requested)
  ? requested
  : ''
const daily = challenge.includes('-')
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
  best = Number(localStorage.getItem(bestKey)) || 0
  learned = !!localStorage.getItem('vault.learned')
} catch {}
let seed = challenge || newSeed()
$('#mode').href = challenge
  ? location.pathname
  : '?run=' + new Date().toISOString().slice(0, 10)
$('#mode').textContent = challenge ? 'Random game' : 'Daily heist'
if (challenge) {
  $('header p').textContent =
    (daily ? 'Daily heist · ' + challenge : 'Friend challenge') +
    ' · Same dice for everyone'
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
  $('.meter div').style.width = risk + '%'
  $('#upside').textContent =
    count === 5
      ? 'Find ' + next[0] + ' to double your bag and escape!'
      : 'Safe roll adds ' +
        money(Math.min(...rewards)) +
        ' to ' +
        money(2 * Math.max(...rewards)) +
        '.'
}
function draw(toss = false) {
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
  $('#best').textContent = money(best)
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
  $('#mode').hidden = !done && (s.room !== 1 || !picking || !!s.used.length)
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
  $('#actions').hidden = picking
  $('#roll').disabled = picking
  $('#roll').innerHTML = done
    ? challenge
      ? 'Retry same dice'
      : 'Play again'
    : closed
    ? 'Next vault →'
    : 'Roll again<small>×' + (s.used.length + 1) + ' payout</small>'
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
    if (!Vault.pick(s, n)) return
    draw()
    pulse($('#cash'))
    pulse($('#locks').children[n - 1])
  }
})
$('#roll').onclick = () => {
  if (s.phase === 'done') {
    s = Vault.fresh()
    seed = challenge || newSeed()
  }
  if (s.phase === 'between') Vault.next(s)
  if (Vault.rollChallenge(s, seed)) draw(true)
}
$('#bank').onclick = () => {
  if (Vault.bank(s)) {
    draw()
    pulse($('#banked'))
  }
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
Vault.rollChallenge(s, seed)
draw(true)
