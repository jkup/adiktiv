const assert = require('assert').strict
const Room = require('./room')
const run = (g, n, x = 0, y = 0) => {
  while (n--) g.tick(x, y)
}
const follow = (g) => g.tick(g.s.target.x - g.s.p.x, g.s.target.y - g.s.p.y)
{
  const g = Room.create()
  run(g, Room.length - 1)
  assert.equal(g.s.over, '')
  g.tick(0, 0)
  assert.match(g.s.over, /crystal/)
  run(g, 20)
  assert.equal(g.s.frame, Room.length)
}
{
  const g = Room.create()
  for (let i = 0; i < Room.length; i++) {
    if (!g.s.taken) follow(g)
    else g.tick(0, 0)
  }
  assert.equal(g.s.loop, 2)
  assert.equal(g.s.ghosts[0].path.length, Room.length + 1)
  assert.deepEqual(g.s.ghosts[0].path[0], { x: 210, y: 279 })
  run(g, 48)
  assert.equal(g.s.over, '')
  run(g, 60)
  assert.match(g.s.over, /echo/)
  const { loop, player, ghost } = g.s.collision
  assert.equal(loop, 1)
  assert.equal(player.length, ghost.length)
  assert(player.length <= Room.hz + 1)
  assert.deepEqual(player[player.length - 1], g.s.p)
  assert.deepEqual(ghost[ghost.length - 1], g.s.ghosts[0].path[g.s.frame])
}
{
  const g = Room.create()
  while (g.s.total < 4 && !g.s.over) follow(g)
  assert(g.s.shield)
  assert.equal(g.s.score, 70)
  run(g, Room.length - g.s.frame)
  while (g.s.shield && !g.s.over) g.tick(0, 0)
  assert(!g.s.shield)
  assert(!g.s.over)
}
{
  const g = Room.create()
  g.tick(1, 1)
  assert(
    Math.abs(Math.hypot(g.s.p.x - 210, g.s.p.y - 279) - 305 / Room.hz) < 1e-7,
  )
  run(g, 300, -1, -1)
  assert.deepEqual(g.s.p, { x: 15, y: 15 })
}
{
  const events = []
  const g = Room.create(Math.random, (type, p) => {
    if (type === 'graze') events.push(p.points)
  })
  const ghost = (x) => ({ path: Array(Room.length + 1).fill({ x, y: 279 }) })
  g.s.ghosts.push(ghost(175), ghost(300))
  run(g, 49)
  assert.deepEqual(events, [])
  run(g, 10, 1)
  assert.deepEqual(events, [15])
  run(g, 13, 1)
  run(g, 23, -1)
  assert.deepEqual(events, [15, 30])
  run(g, 12, 1)
  assert.equal(g.s.dodges, 2)
  assert.equal(g.s.score, 45)
}
{
  const g = Room.create()
  g.s.ghosts.push({ path: Array(Room.length + 1).fill({ x: 175, y: 279 }) })
  run(g, 49)
  run(g, 8, -1)
  assert(g.s.over)
  assert.equal(g.s.dodges, 0)
}
{
  const daily = (day) =>
    Room.create(
      () => {
        throw Error('Daily used unseeded randomness')
      },
      () => {},
      day,
    )
  const a = daily('2026-12-05'),
    b = daily('2026-12-05'),
    c = daily('2026-12-06')
  for (const g of [a, b, c]) while (!g.s.taken) follow(g)
  assert.deepEqual(a.s.target, b.s.target)
  assert.notDeepEqual(a.s.target, c.s.target)
  const forecast = a.s.nextLoop
  while (a.s.taken < 4) follow(a)
  for (const g of [a, b]) run(g, Room.length - g.s.frame)
  assert.deepEqual(a.s.target, forecast)
  assert.notEqual(a.s.total, b.s.total)
  assert.deepEqual(a.s.target, b.s.target)
}
console.log('Echo Room checks passed')

{
  const base = 'https://example.com/echo/?old=1#fragment'
  const today = '2026-12-05'
  const read = (url) => Room.challenge(url, today)
  assert.deepEqual(read(Room.challengeURL(base, today, 42, 123)), {
    day: today, seed: null, beat: 123,
  })
  assert.deepEqual(read(Room.challengeURL(base, '', 0, 0)), {
    day: '', seed: 0, beat: 0,
  })
  assert.equal(read('https://example.com/?daily=today').day, today)
  assert.deepEqual(read('https://example.com/?daily=2026-02-30&beat=-1&seed=4294967296'), {
    day: '', seed: null, beat: null,
  })
  assert.equal(Room.challengeURL(base, ''), 'https://example.com/echo/')
  const a = Room.create(Room.seeded(387))
  const b = Room.create(Room.seeded(387))
  for (let i = 0; i < Room.length * 2; i++) {
    follow(a)
    follow(b)
  }
  assert.deepEqual(a.s, b.s)
}
