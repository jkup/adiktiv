const assert = require('assert').strict
const Hunt = require('./hunt')
function test(name, fn) {
  fn()
  console.log('✓', name)
}
const up = -Math.PI / 2
const clone = (s) => JSON.parse(JSON.stringify(s))
function finish(g) {
  let frames = 0
  while (g.s.phase === 'moving') {
    g.step()
    assert(++frames < 1500)
  }
}
function arena() {
  const events = [],
    g = Hunt.create(23, (type, e) => events.push({ type, ...e }))
  g.s.fish = [{ x: 45, y: 55, k: 0, r: 17, crown: true }]
  return { ...g, events }
}
test('Opening teaches growth, then the same shot can bend to take the second crown', () => {
  const g = Hunt.create(88)
  assert(g.launch(up))
  assert(!g.launch(up))
  while (g.s.combo < 5 && g.s.phase === 'moving') g.step()
  assert.equal(g.s.score, 1600)
  assert.equal(g.s.player.k, 1)
  const f = g.s.fish.find((a) => a.crown),
    p = g.s.player,
    remaining = g.s.distance
  assert(g.redirect(Math.atan2(f.y - p.y, f.x - p.x)))
  assert.equal(g.s.distance, remaining + 300)
  assert(!g.redirect(0))
  finish(g)
  assert.equal(g.s.phase, 'pick')
  assert.equal(g.s.shots, 4)
  assert(g.s.bestCombo >= 6)
  assert.equal(new Set(g.s.choices).size, 3)
  assert(!g.choose('invalid'))
  assert(g.choose(g.s.choices[0]))
  assert.equal(g.s.level, 2)
  assert(g.s.turn)
})
test('Preview uses the same path, preserves state, and emits no events', () => {
  const g = arena(),
    state = clone(g.s),
    a = 0.75
  const path = g.preview(a)
  assert.deepEqual(g.s, state)
  assert.deepEqual(g.events, [])
  g.launch(a)
  for (const point of path.slice(1)) {
    g.step()
    assert.equal(point.x, g.s.player.x)
    assert.equal(point.y, g.s.player.y)
  }
  assert(g.s.banks > 0)
})
test('A larger fish blocks a shot without being eaten', () => {
  const g = arena()
  g.s.fish.push({ x: 215, y: 425, k: 3, r: 23, crown: false })
  g.launch(up)
  for (let i = 0; i < 18; i++) g.step()
  assert(g.s.dy > 0)
  assert.equal(g.s.combo, 0)
  assert.equal(g.s.banks, 1)
})
test('Portal preview lifts the pen and matches the actual exit and heading', () => {
  const g = arena()
  g.s.portals = [
    { x: 215, y: 475, r: 28 },
    { x: 100, y: 300, r: 28 },
  ]
  const path = g.preview(up)
  assert.equal(path.filter((p) => p.jump).length, 1)
  g.launch(up)
  for (const p of path.slice(1)) {
    g.step()
    assert.equal(p.x, g.s.player.x)
    assert.equal(p.y, g.s.player.y)
  }
  assert.equal(g.s.dy, -1)
  assert.equal(g.events.filter((e) => e.type === 'portal').length, 1)
})
test('A mine ends the last shot unless a shield absorbs it', () => {
  for (const shield of [false, true]) {
    const g = arena()
    g.s.shots = 1
    g.s.mines = [{ x: 215, y: 440, r: 19 }]
    if (shield) g.s.perks.push('shield')
    g.launch(up)
    for (let i = 0; i < 22; i++) g.step()
    assert.equal(g.s.phase, shield ? 'moving' : 'over')
    assert.equal(g.s.mines.length, 0)
    assert.equal(g.events[0].blocked, shield)
  }
})
test('Mid-shot save and restore reproduce scores, position, and remaining food', () => {
  const g = Hunt.create('daily')
  g.launch(up)
  for (let i = 0; i < 45; i++) g.step()
  const restored = Hunt.create(null, undefined, clone(g.s))
  finish(g)
  finish(restored)
  assert.deepEqual(restored.s, g.s)
})
test('Choices apply immediately, temporary ammo expires, and a whale gets a full reef', () => {
  const g = arena()
  const pick = (id) => {
    g.s.phase = 'pick'
    g.s.choices = [id]
    assert(g.choose(id))
  }
  g.s.player.k = 9
  pick('ammo')
  assert.equal(g.s.shots, 6)
  assert.equal(g.s.player.k, 9)
  pick('feast')
  assert.equal(g.s.shots, 4)
  assert.equal(g.s.score, 1500)
  assert.equal(g.s.player.k, 0)
  pick('range')
  assert.equal(g.s.range, 1030)
  pick('sight')
  assert.equal(g.s.sight, 420)
  pick('bite')
  assert.equal(g.s.bite, 9)
  pick('bank')
  assert.equal(g.s.bankBonus, 100)
  pick('surge')
  assert.equal(g.s.surge, 55)
})
test('Seeded reefs reproduce layouts and provide a working first portal approach', () => {
  for (let seed = 0; seed < 30; seed++) {
    function third() {
      const g = Hunt.create(seed)
      for (let i = 0; i < 2; i++) {
        g.s.phase = 'pick'
        g.s.choices = ['bank']
        g.choose('bank')
      }
      return g
    }
    const g = third()
    assert.deepEqual(g.s, third().s)
    assert.equal(g.s.portals.length, 2)
    g.launch(up)
    finish(g)
    assert(g.s.fish.filter((f) => f.crown).length < g.s.crowns)
  }
})
// A deliberately simple lookahead player tests the full public API, including
// later reefs with fewer shots. No private generation hints or redirects.
test('Lookahead clears 15 reefs across seeds without redirects', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const g = Hunt.create(seed),
      s = g.s
    while (s.level <= 15) {
      if (s.phase === 'pick') {
        g.choose(s.choices[0])
        continue
      }
      assert.equal(s.phase, 'aim')
      const angles = s.fish.map((f) =>
        Math.atan2(f.y - s.player.y, f.x - s.player.x),
      )
      for (let i = 0; i < 24; i++) angles.push((i * Math.PI) / 12)
      let best = -Infinity,
        aim
      for (const angle of angles) {
        const h = Hunt.create(null, undefined, clone(s))
        h.launch(angle)
        finish(h)
        const score =
          -1000 * h.s.fish.filter((f) => f.crown).length -
          10 * h.s.fish.length -
          h.s.mines.length
        if (score > best) {
          best = score
          aim = angle
        }
      }
      g.launch(aim)
      finish(g)
    }
  }
})
test('Shared links reproduce free, guided and archived daily dives without using the free save', () => {
  for (const [daily, guided] of [
    [false, false],
    [false, true],
    [true, false],
  ]) {
    const original = Hunt.create(
      20261205,
      undefined,
      undefined,
      daily,
      guided,
    ).s
    const query = Hunt.challengeQuery(original, daily ? '2026-12-05' : 'free')
    const link = Hunt.challenge(query, '2026-12-06')
    assert.notEqual(link.mode, 'free')
    assert.deepEqual(
      Hunt.create(link.seed, undefined, undefined, daily, link.guided).s,
      original,
    )
  }
  for (const invalid of [
    '?daily=2026-02-30',
    '?daily=2027-01-01',
    '?dive=-3',
    '?dive=Infinity',
    '?dive=1.2',
  ])
    assert.equal(Hunt.challenge(invalid, '2026-12-06'), null)
})
test('Challenges preserve layout and target without importing a score', () => {
  const today = '2026-12-06'
  for (const query of ['?dive=61&lessons=1', '?daily=2026-12-05']) {
    const link = Hunt.challenge(query, today)
    const daily = query.startsWith('?daily')
    const s = Hunt.create(link.seed, undefined, undefined, daily, link.guided).s
    assert.equal(s.score, 0)
    s.score = 12345
    const next = Hunt.challenge(Hunt.challengeQuery(s, link.mode), today)
    assert.deepEqual(next, { ...link, beat: 12345 })
  }
  for (const bad of ['-1', '1e5', 'Infinity', '9007199254740992', '1.5'])
    assert.equal(Hunt.challenge('?dive=1&beat=' + bad, today).beat, 0)
  assert.equal(Hunt.challenge('?daily=today', today).seed, 20261206)
  assert.equal(Hunt.challenge('?daily=today', '2026-12-07').seed, 20261207)
})
