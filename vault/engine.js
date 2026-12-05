const Vault = (() => {
  const fresh = () => ({
    room: 1,
    bank: 0,
    hauls: [],
    cash: 0,
    used: [],
    dice: [],
    phase: 'ready',
    busted: false,
    message: 'Roll to crack the first vault.',
  })
  const risk = (s) => Math.round(100 * (s.used.length / 6) ** 2)
  function payout(s, face, doubles = false) {
    const pair = s.used.includes(7 - face) ? 500 : 0
    return (face * 100 + pair) * (s.used.length + 1) * (doubles ? 2 : 1)
  }
  function prize(s, face) {
    if (s.phase !== 'pick' || !s.dice.includes(face) || s.used.includes(face))
      return 0
    return payout(s, face, s.dice[0] === s.dice[1])
  }
  // Bonuses stay at risk until the player leaves the vault.
  function contract(s) {
    const has = (n) => s.used.includes(n)
    switch (s.room) {
      case 2:
        return { goal: 'Take both 2 and 5', value: 2400, met: has(2) && has(5) }
      case 3:
        if (s.used.length > 3 || (s.used.length === 3 && s.phase === 'pick'))
          return null
        return {
          goal: 'Bank after exactly 3 picks',
          value: 3200,
          met: s.used.length === 3,
          expires: true,
        }
      case 4:
        return {
          goal: 'Take all odd numbers (1, 3, 5)',
          value: 6000,
          met: [1, 3, 5].every(has),
        }
      case 5:
        return {
          goal: 'Take at least 5 dice',
          value: 9000,
          met: s.used.length >= 5,
        }
      default:
        return null
    }
  }
  function bonus(s) {
    const job = contract(s)
    return job && job.met ? job.value : 0
  }
  function finish(s, keep) {
    const sweep = s.used.length === 6
    const extra = bonus(s)
    const haul = s.cash * (sweep ? 2 : 1) + extra
    s.busted = !keep
    s.hauls.push(keep ? haul : 0)
    if (keep) s.bank += haul
    s.message = keep
      ? (sweep ? 'Clean sweep! Doubled your bag. ' : '') +
        'Banked ' +
        money(haul) +
        (extra ? ' including a ' + money(extra) + ' bonus.' : '.')
      : 'Two reds! Lost ' + money(haul) + ' from this vault.'
    s.cash = 0
    s.phase = s.room === 5 ? 'done' : 'between'
  }
  // Index the stream by vault and pick. Banking early never changes
  // the dice a friend gets in a later vault on the same challenge.
  function rollChallenge(s, seed) {
    const key = seed + '/' + s.room + '/' + s.used.length
    let hash = 2166136261
    for (const c of key) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619)
    function random() {
      let n = (hash += 0x6d2b79f5)
      n = Math.imul(n ^ (n >>> 15), n | 1)
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296
    }
    // Guided runs always start with a choice, even on a friend's device.
    if (seed.startsWith('g') && s.room === 1 && !s.used.length) {
      const opening = [0.25, 0.75]
      return roll(s, () => opening.shift())
    }
    return roll(s, random)
  }
  function roll(s, rand = Math.random) {
    if (s.phase !== 'ready') return false
    s.dice = [1 + Math.floor(6 * rand()), 1 + Math.floor(6 * rand())]
    s.phase = 'pick'
    if (s.dice.every((d) => s.used.includes(d))) {
      finish(s, false)
    } else if (s.dice.some((d) => s.used.includes(d))) {
      s.message = 'One red is safe! Take the other die.'
    } else if (s.dice[0] === s.dice[1]) {
      s.message = 'Doubles! Tap either die for double cash.'
    } else {
      s.message = 'Tap one die to take its cash.'
    }
    return true
  }
  const money = (n) => '$' + n.toLocaleString('en-US')
  function pick(s, face) {
    const gain = prize(s, face)
    if (s.phase !== 'pick' || !gain) return false
    s.cash += gain
    s.message =
      '+' + money(gain) + '! Now ' + face + ' turns red for future rolls.'
    s.used.push(face)
    s.phase = 'ready'
    if (s.used.length === 6) finish(s, true)
    return true
  }
  function bank(s) {
    if (s.phase !== 'ready' || !s.cash) return false
    finish(s, true)
    return true
  }
  function next(s) {
    if (s.phase !== 'between') return false
    Object.assign(s, fresh(), {
      bank: s.bank,
      hauls: s.hauls,
      room: s.room + 1,
    })
    return true
  }
  return {
    fresh,
    risk,
    contract,
    bonus,
    payout,
    prize,
    money,
    roll,
    rollChallenge,
    pick,
    bank,
    next,
  }
})()
if (typeof module !== 'undefined') module.exports = Vault
