const $ = (q) => document.querySelector(q)
const { money } = Vault
let s = Vault.fresh(),
  best = 0
try {
  best = Number(localStorage.getItem('vault.best')) || 0
} catch {}
const dice = [...document.querySelectorAll('#dice button')]
const pips = [
  [],
  [5],
  [1, 9],
  [1, 5, 9],
  [1, 3, 7, 9],
  [1, 3, 5, 7, 9],
  [1, 3, 4, 6, 7, 9],
]
function draw(toss = false) {
  if (s.bank > best) {
    best = s.bank
    try {
      localStorage.setItem('vault.best', String(best))
    } catch {}
  }
  const picking = s.phase === 'pick',
    done = s.phase === 'done',
    closed = done || s.phase === 'between'
  $('#room').textContent = s.room + ' / 5'
  $('#banked').textContent = money(s.bank)
  $('#best').textContent = money(best)
  $('#bagLabel').textContent = done
    ? 'Final haul'
    : closed
      ? 'Banked so far'
      : 'In the bag'
  $('#cash').textContent = money(closed ? s.bank : s.cash)
  $('#status').textContent = s.message
  $('#locks').innerHTML = [1, 2, 3, 4, 5, 6]
    .map(
      (n) =>
        '<span class="' +
        (s.used.includes(n) ? 'red' : '') +
        '">' +
        n +
        (s.used.includes(n) ? '×' : '') +
        '</span>',
    )
    .join('')
  $('#hint').textContent = closed
    ? done
      ? 'Five vaults complete. Can you beat your haul?'
      : 'The next vault starts with no alarms.'
    : 'Roll two reds and lose the bag. Bank to keep it.'
  dice.forEach((b, i) => {
    const n = s.dice[i],
      red = s.used.includes(n),
      gain = Vault.prize(s, n)
    b.disabled = !picking || red
    b.className = (red ? 'red ' : '') + (toss ? 'toss' : '')
    const label = red ? 'Alarm' : picking ? '+' + money(gain) : 'Safe'
    const bonus =
      picking && !red
        ? [
            s.used.includes(7 - n) ? 'Pair +$500' : '',
            s.dice[0] === s.dice[1] ? 'Double!' : '',
          ]
            .filter(Boolean)
            .join(' · ')
        : ''
    b.setAttribute('aria-label', 'Die ' + n + ', ' + label + ' ' + bonus)
    b.innerHTML =
      '<span class="die">' +
      pips[n]
        .map(
          (j) =>
            '<b style="grid-area:' +
            (1 + Math.floor((j - 1) / 3)) +
            '/' +
            (1 + ((j - 1) % 3)) +
            '"></b>',
        )
        .join('') +
      '</span>' +
      label +
      '<small>' +
      bonus +
      '</small>'
  })
  $('#roll').disabled = picking
  $('#roll').innerHTML = done
    ? 'Play again'
    : closed
      ? 'Next vault →'
      : picking
        ? 'Pick a die<small>×' + (s.used.length + 1) + ' payout</small>'
        : 'Roll again<small>' +
          Vault.risk(s) +
          '% alarm risk · ×' +
          (s.used.length + 1) +
          ' payout</small>'
  $('#bank').hidden = closed
  $('#bank').disabled = picking || !s.cash
  $('#bank').textContent = 'Bank ' + money(s.cash)
}
dice.forEach(
  (b, i) =>
    (b.onclick = () => {
      if (Vault.pick(s, s.dice[i])) draw()
    }),
)
$('#roll').onclick = () => {
  if (s.phase === 'done') s = Vault.fresh()
  if (s.phase === 'between') Vault.next(s)
  if (Vault.roll(s)) draw(true)
}
$('#bank').onclick = () => {
  if (Vault.bank(s)) draw()
}
$('#help').onclick = () => $('dialog').showModal()
document.addEventListener('keydown', (e) => {
  if ($('dialog').open || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.code === 'Space') {
    e.preventDefault()
    $('#roll').click()
  }
  if (e.code === 'KeyB') $('#bank').click()
  if (e.key === '1' || e.key === '2') dice[+e.key - 1].click()
})
Vault.roll(s)
draw(true)
