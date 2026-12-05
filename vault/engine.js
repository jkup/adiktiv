const Vault = (() => {
  const fresh = () => ({
    room: 1,
    bank: 0,
    cash: 0,
    used: [],
    dice: [],
    phase: 'ready',
    message: 'Roll to crack the first vault.',
  })
  const risk = (s) => Math.round(100 * (s.used.length / 6) ** 2)
  function prize(s, face) {
    if (!s.dice.includes(face) || s.used.includes(face)) return 0
    const pair = s.used.includes(7 - face) ? 500 : 0
    return (
      (face * 100 + pair) *
      (s.used.length + 1) *
      (s.dice[0] === s.dice[1] ? 2 : 1)
    )
  }
  function finish(s, message, keep) {
    if (keep) s.bank += s.cash
    s.message = message
    s.cash = 0
    s.phase = s.room === 5 ? 'done' : 'between'
  }
  function roll(s, rand = Math.random) {
    if (s.phase !== 'ready') return false
    s.dice = [1 + Math.floor(6 * rand()), 1 + Math.floor(6 * rand())]
    s.phase = 'pick'
    if (s.dice.every((d) => s.used.includes(d))) {
      finish(s, 'Alarm! Lost ' + money(s.cash) + ' from this vault.', false)
    } else
      s.message =
        s.dice[0] === s.dice[1]
          ? 'Doubles! Take twice the payout.'
          : 'Pick one safe die to add to your bag.'
    return true
  }
  const money = (n) => '$' + n.toLocaleString('en-US')
  function pick(s, face) {
    const gain = prize(s, face)
    if (s.phase !== 'pick' || !gain) return false
    s.cash += gain
    s.message =
      (s.used.includes(7 - face) ? 'Pair of seven! ' : '') +
      '+' +
      money(gain) +
      ' in the bag.'
    s.used.push(face)
    s.phase = 'ready'
    if (s.used.length === 6) {
      s.cash *= 2
      finish(s, 'Clean sweep! Doubled and banked ' + money(s.cash) + '.', true)
    }
    return true
  }
  function bank(s) {
    if (s.phase !== 'ready' || !s.cash) return false
    finish(s, 'Escaped with ' + money(s.cash) + '.', true)
    return true
  }
  function next(s) {
    if (s.phase !== 'between') return false
    Object.assign(s, fresh(), { bank: s.bank, room: s.room + 1 })
    return true
  }
  return { fresh, risk, prize, money, roll, pick, bank, next }
})()
if (typeof module !== 'undefined') module.exports = Vault
