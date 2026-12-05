const games = [...document.querySelectorAll('.games a')]
const shuffle = document.querySelector('#shuffle')
shuffle.hidden = false
shuffle.onclick = () =>
  location.assign(games[Math.floor(Math.random() * games.length)].href)

// Paint both covers with the game's own characters.
for (const id of ['frenzy', 'classic']) {
  const c = document.getElementById(id).getContext('2d')
  c.scale(1.5, 1.5)
  const classic = id === 'classic'
  const g = c.createLinearGradient(0, 0, 180, 360)
  g.addColorStop(0, classic ? '#c066d9' : '#13d3df')
  g.addColorStop(1, classic ? '#4725a2' : '#0640a0')
  c.fillStyle = g
  c.fillRect(0, 0, 600, 360)
  for (let i = 0; i < 14; i++) {
    c.fillStyle = '#ffffff0d'
    c.beginPath()
    c.moveTo(300, 180)
    c.arc(300, 180, 420, i * 0.45, i * 0.45 + 0.18)
    c.fill()
  }
  for (let i = 0; i < 65; i++) {
    c.beginPath()
    c.arc((i * 113) % 605, (i * 71) % 360, 2 + (i % 14), 0, Math.PI * 2)
    c.strokeStyle = '#bfffff55'
    c.lineWidth = 2
    c.stroke()
  }
  if (classic) {
    for (const [k, x, y, r, a] of [
      [1, 36, 96, 89, -0.2],
      [2, 535, 85, 91, 0.3],
      [3, 112, 272, 104, 0.2],
      [4, 456, 288, 124, -0.2],
      [0, 298, 160, 151, -0.18],
    ])
      Art.draw(c, k, x, y, r, a)
  } else {
    c.lineCap = 'round'
    for (const [width, color] of [
      [80, '#63f9ff45'],
      [48, '#72fff0'],
      [24, '#f5ffba'],
    ]) {
      c.beginPath()
      c.moveTo(-40, 300)
      c.quadraticCurveTo(150, 380, 304, 195)
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    }
    Art.draw(c, 0, 92, 94, 68, -0.36)
    Art.draw(c, 2, 526, 251, 83, 0.32)
    Art.draw(c, 1, 307, 196, 151, -0.19)
    c.translate(290, 75)
    c.rotate(-0.24)
    c.beginPath()
    c.moveTo(-52, 20)
    c.lineTo(-66, -40)
    c.lineTo(-22, -14)
    c.lineTo(0, -60)
    c.lineTo(26, -14)
    c.lineTo(65, -42)
    c.lineTo(52, 20)
    c.closePath()
    c.fillStyle = '#ffdf36'
    c.fill()
    c.strokeStyle = '#15294b'
    c.lineJoin = 'round'
    c.lineWidth = 8
    c.stroke()
    c.fillStyle = '#ff5789'
    c.beginPath()
    c.arc(0, -1, 10, 0, Math.PI * 2)
    c.fill()
  }
}

// Read the same device records the games use, including on back navigation.
const records = {
  'echo/': ['echoBest', 'Best '],
  'vault/': ['vault.best', 'Best $'],
  'orbit/': ['slip.best', 'Best ', ' m'],
  'fuse/': ['fuse.lights.stars', 'Stars ★ '],
  'bounce/': ['ink.best', 'Best '],
  'gulp/': ['frenzy.best.free', 'Free dive best '],
  'gulp/classic.html': ['gulp.best', 'Best '],
}
function refreshRecords() {
  for (const game of games) {
    const record = records[game.getAttribute('href')]
    if (!record) continue
    const [key, prefix, suffix = ''] = record
    let score
    try {
      const value = localStorage.getItem(key)
      score =
        key === 'fuse.lights.stars'
          ? JSON.parse(value || '[]').length
          : Number(value)
    } catch {
      return
    }
    let label = game.querySelector('.record')
    if (!Number.isFinite(score) || score <= 0) {
      label?.remove()
      continue
    }
    if (!label) {
      label = document.createElement('strong')
      label.className = 'record'
      game.querySelector('div').append(label)
    }
    label.textContent = prefix + score.toLocaleString() + suffix
  }
}
window.addEventListener('pageshow', refreshRecords)
window.addEventListener('storage', refreshRecords)

const share = document.querySelector('#share')
share.hidden = !(navigator.share || navigator.clipboard?.writeText)
let restoreLabel
share.onclick = async () => {
  const url = new URL('./', location.href).href
  if (navigator.share) {
    try {
      await navigator.share({ title: document.title, url })
      return
    } catch (err) {
      if (err.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    share.textContent = 'Link copied!'
    clearTimeout(restoreLabel)
    restoreLabel = setTimeout(() => {
      share.textContent = 'Share arcade'
    }, 2200)
  } catch {
    window.prompt('Copy the arcade link', url)
  }
}

// Match only catalog entries. Never turn an arbitrary stored URL into a link.
function refreshRecent() {
  const recent = document.querySelector('#recent')
  recent.hidden = true
  try {
    const saved = localStorage.getItem('arcade.recent')
    if (!saved) return
    const url = new URL(saved, location.href)
    const game = games.find((link) => {
      const path = new URL(link.href).pathname
      return (
        url.origin === location.origin &&
        url.pathname === path &&
        !url.username &&
        !url.password
      )
    })
    if (!game) return
    recent.href = game.href + url.search
    recent.querySelector('strong').textContent =
      game.querySelector('h3').textContent
    recent.hidden = false
  } catch {
    // The full catalog stays usable without storage.
  }
}
window.addEventListener('pageshow', refreshRecent)
window.addEventListener('storage', refreshRecent)
