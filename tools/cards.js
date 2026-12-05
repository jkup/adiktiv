// Offline artwork for link previews. Reuse the games' vector characters and
// Gulp's canvas sprites. Only the exported PNGs ship with the arcade.
const ink = '#100d24',
  cream = '#fff9e8',
  lime = '#c3fa54',
  tau = Math.PI * 2
let c
const sprites = {}
async function image(svg) {
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await img.decode()
  return img
}
async function characters() {
  const sources = {}
  await Promise.all(
    ['echo', 'bounce', 'vault', 'orbit', 'fuse'].map(async (name) => {
      const xml = await (await fetch('../' + name + '/cover.svg')).text()
      sources[name] = new DOMParser().parseFromString(xml, 'image/svg+xml')
    }),
  )
  const specs = [
    ['ghost', 'echo', '#ghost', 100],
    ['runner', 'echo', 'g[transform^="translate(476"]', 100],
    ['ball', 'bounce', 'g[transform^="translate(372"]', 112],
    ['star', 'bounce', '#star', 55],
    ['die', 'vault', '#die', 110],
    ['coin', 'vault', '#coin', 40],
    ['planet', 'orbit', 'g[transform^="translate(188"]', 200],
    ['comet', 'orbit', 'g[transform^="translate(447"]', 80],
    ['lamp', 'fuse', '#on', 112],
    ['off', 'fuse', '#off', 65],
  ]
  await Promise.all(
    specs.map(async ([key, game, selector, r]) => {
      const doc = sources[game],
        node = doc.querySelector(selector).cloneNode(true)
      node.removeAttribute('transform')
      node.removeAttribute('id')
      if (key === 'ball') node.setAttribute('stroke', '#13243e')
      const xml = (n) => new XMLSerializer().serializeToString(n)
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="${-r} ${-r} ${2 * r} ${2 * r}" stroke-linejoin="round">${xml(doc.querySelector('defs'))}${xml(node)}</svg>`
      sprites[key] = await image(svg)
    }),
  )
  sprites.logo = await image(
    (await (await fetch('../mark.svg')).text()).replace(
      '<svg ',
      '<svg width="256" height="256" ',
    ),
  )
}
function at(x, y, deg, fn) {
  c.save()
  c.translate(x, y)
  c.rotate((deg * Math.PI) / 180)
  fn()
  c.restore()
}
function sprite(name, x, y, r, angle = 0, flip = false) {
  at(x, y, angle, () => {
    if (flip) c.scale(-1, 1)
    c.drawImage(sprites[name], -r, -r, r * 2, r * 2)
  })
}
function path(d, fill, stroke, width = 1) {
  const p = new Path2D(d)
  if (fill) {
    c.fillStyle = fill
    c.fill(p)
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke(p)
  }
}
function dot(x, y, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
}
function glint(x, y, r, color = cream) {
  at(x, y, 0, () => {
    c.scale(r / 20, r / 20)
    path('M0 -24 Q3 -3 19 0 Q3 3 0 24 Q-3 3 -19 0 Q-3 -3 0 -24', color)
  })
}
function backdrop(base, bright, x = 920, y = 300) {
  const g = c.createRadialGradient(x, y, 0, x, y, 900)
  g.addColorStop(0, bright)
  g.addColorStop(1, base)
  c.fillStyle = g
  c.fillRect(0, 0, 1200, 630)
  for (let i = 0; i < 32; i++)
    at(x, y, i * 11.25, () => path('M0 0L1500 -65L1500 60Z', '#ffffff0b'))
  for (let y = 0; y < 640; y += 12)
    for (let x = (y % 24) / 2; x < 1210; x += 12) {
      const r = Math.max(0, 3.5 - Math.min(x + y, 1830 - x - y) / 160)
      if (r) dot(x, y, r, '#ffffff20')
    }
  for (let i = 0; i < 55; i++)
    dot(
      (i * 419 + 32) % 1200,
      (i * i * 73 + 77) % 630,
      1 + (i % 3),
      '#ffffff60',
    )
}
function trail(d, colors, widths) {
  colors.forEach((color, i) => path(d, null, color, widths[i]))
}
function crown(x, y, angle) {
  at(x, y, angle, () => {
    path(
      'M-61 32L-79 -43L-34 -14L0 -66L32 -14L80 -43L60 32Z',
      '#ffdb32',
      ink,
      10,
    )
    path('M-59 15H58L55 27H-55Z', '#ff9534')
    path('M0 -22L14 -5L0 12L-14 -5Z', '#ff4386', ink, 4)
    for (const [x, y] of [
      [-79, -43],
      [0, -66],
      [80, -43],
    ]) {
      dot(x, y, 11, ink)
      dot(x, y, 6, cream)
    }
  })
}
// Fit actual ink bounds, including overhangs, so the same layout works across
// system font implementations. Stack outlines to give the letters depth.
function letters(text, x, y, w, h, color, depth = '#6450ca', stroke = 9) {
  c.save()
  c.font = '1000 180px system-ui, "Arial Black", sans-serif'
  c.letterSpacing = '-7px'
  const m = c.measureText(text)
  c.translate(x, y)
  c.transform(1, 0, -0.14, 1, h * 0.07, 0)
  c.scale(
    w / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft),
    h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
  )
  const left = m.actualBoundingBoxLeft,
    top = m.actualBoundingBoxAscent
  for (const [dy, fill, outline] of [
    [19, ink, stroke * 2],
    [11, depth, stroke * 2],
    [0, color, stroke * 1.65],
  ]) {
    c.lineWidth = outline
    c.strokeStyle = ink
    c.strokeText(text, left, top + dy)
    c.fillStyle = fill
    c.fillText(text, left, top + dy)
  }
  c.restore()
}
function brand() {
  sprite('logo', 94, 89, 28)
  c.fillStyle = cream
  c.font = 'italic 1000 31px system-ui'
  c.letterSpacing = '-1px'
  c.fillText('ADIKTIV', 136, 100)
}
function title(lines, accent, depth, hook) {
  brand()
  at(74, 197, -5, () => {
    letters(lines[0], 0, 0, lines[2], 121, cream, depth)
    letters(lines[1], -9, 135, lines[3], 123, accent, depth)
  })
  c.save()
  c.font = '800 38px system-ui'
  c.letterSpacing = '-1px'
  c.fillStyle = cream
  c.fillText(hook, 67, 555, 575)
  c.restore()
}
function home() {
  backdrop('#10101e', '#5033a6', 600, 310)
  trail(
    'M-50 550Q160 490 335 -65',
    ['#1b0c32', '#fa327b', '#ff9d48', '#fff05e'],
    [91, 73, 45, 19],
  )
  trail(
    'M820 710Q1040 500 1260 467',
    [ink, '#25e7de', '#d3ff69'],
    [118, 96, 40],
  )
  sprite('planet', 105, 94, 203, -27)
  sprite('coin', 360, 64, 44, -26)
  sprite('die', 1056, 111, 139, 19)
  sprite('coin', 1184, 236, 58, 32)
  sprite('ghost', 126, 347, 174, 9)
  sprite('ball', 1087, 350, 143, -18)
  Art.draw(c, 1, 979, 558, 146, -0.22)
  crown(957, 443, -18)
  Art.draw(c, 0, 256, 580, 121, 0.26)
  sprite('star', 53, 559, 63, -17)
  sprite('lamp', 825, 73, 100)
  at(825, 73, 10, () => path('M7 -33L-22 5H-3L-7 34L23 -7H4Z', ink))
  for (const p of [
    [235, 170, 20],
    [314, 467, 14],
    [1160, 524, 21],
    [74, 251, 12],
    [906, 135, 21],
    [800, 542, 15],
    [465, 90, 11],
  ])
    glint(...p)
  at(600, 298, -6, () => {
    letters('ADIKTIV', -340, -126, 680, 139, lime, '#548523')
    letters('ARCADE', -293, 32, 586, 120, cream, '#8165ff')
  })
  sprite('logo', 600, 84, 36)
  c.fillStyle = lime
  c.beginPath()
  c.roundRect(409, 516, 382, 62, 31)
  c.fill()
  c.textAlign = 'center'
  c.fillStyle = ink
  c.font = '950 26px system-ui'
  c.letterSpacing = '1px'
  c.fillText('7 FREE BROWSER GAMES', 600, 557, 342)
}
function echo() {
  backdrop('#230828', '#b90756')
  path(
    'M557 580L798 340L654 373L982 85L1110 185L839 341L960 314Z',
    '#ffb320',
    ink,
    14,
  )
  path('M623 520L842 312L728 344L996 128L1051 184L801 355L862 339Z', '#fff065')
  sprite('ghost', 1150, 440, 155, -20, true)
  sprite('ghost', 673, 575, 122, 21)
  sprite('ghost', 868, 400, 234, 17)
  sprite('runner', 1046, 138, 147, 9)
  for (const p of [
    [704, 125, 22],
    [1150, 256, 16],
    [1094, 577, 29],
    [622, 274, 12],
  ])
    glint(...p)
  title(
    ['ECHO', 'ROOM', 439, 494],
    '#ff548e',
    '#b50051',
    'Can you dodge yourself?',
  )
}
function vault() {
  backdrop('#042925', '#029e6c')
  for (const [r, col] of [
    [329, '#052a2a'],
    [315, '#34b48b'],
    [303, '#064a42'],
    [255, '#ffcf54'],
    [243, '#053933'],
    [225, '#127858'],
  ])
    dot(956, 317, r, col)
  for (let i = 0; i < 48; i++)
    at(956, 317, i * 7.5, () => {
      c.fillStyle = '#02bc8b'
      c.fillRect(-3, -299, 6, 22)
    })
  sprite('die', 1045, 319, 192, 24, true)
  sprite('die', 796, 279, 224, -18)
  for (const p of [
    [675, 71, 63, -46],
    [1117, 99, 76, 38],
    [1001, 544, 94, 16],
    [1001, 513, 94, 16],
    [1001, 482, 94, 16],
    [732, 531, 68, -29],
    [1199, 527, 84, -32],
  ])
    sprite('coin', ...p)
  for (const p of [
    [922, 101, 21],
    [874, 466, 22],
    [1164, 398, 18],
  ])
    glint(...p)
  title(
    ['VAULT', 'ZERO', 483, 436],
    '#70ffb8',
    '#048965',
    'Bank the cash or risk another roll?',
  )
}
function orbit() {
  backdrop('#180d47', '#722bd0')
  for (let i = 0; i < 3; i++) {
    c.beginPath()
    c.ellipse(846, 353, 450 + i * 45, 249 + i * 36, -0.49, 0, tau)
    c.strokeStyle = '#edabff45'
    c.lineWidth = 3
    c.stroke()
  }
  sprite('planet', 829, 324, 342, -29)
  trail(
    'M525 686Q1010 654 1083 135',
    [ink, '#ff35b8', '#ff824e', '#fff448', cream],
    [99, 87, 65, 43, 18],
  )
  sprite('comet', 1083, 135, 135, 16)
  for (const p of [
    [735, 89, 19],
    [1149, 475, 31],
    [606, 432, 15],
    [951, 48, 14],
    [868, 555, 18],
  ])
    glint(...p)
  title(
    ['SLIP', 'STREAM', 345, 546],
    '#c69aff',
    '#7446e1',
    'Hold to orbit. Let go to fly.',
  )
}
function bounce() {
  backdrop('#07264e', '#078dd5')
  for (let i = 0; i < 12; i++)
    dot(560 + i * 68, 655 - 45 * Math.sin(i * 2), 85, '#adf6ff')
  trail('M565 -80Q605 284 829 470Q952 196 1245 -63', [ink, cream], [80, 62])
  trail('M595 412L826 478L1147 407', [ink, cream], [44, 20])
  trail('M758 458L826 478L894 463', ['#ffdc32'], [20])
  sprite('ball', 981, 213, 207, 17)
  for (const p of [
    [690, 162, 60, -17],
    [1125, 476, 67, 20],
    [759, 567, 42, 16],
  ])
    sprite('star', ...p)
  title(
    ['INK', 'BOUNCE', 287, 544],
    '#61eaff',
    '#008abf',
    'Draw a spring. Catch some air.',
  )
}
function fuse() {
  backdrop('#13102f', '#503497')
  at(909, 313, -12, () => {
    for (const d of ['M-295 0H401', 'M0 -340V370'])
      trail(d, [ink, '#ffa52a', '#fff884'], [34, 19, 6])
    for (const [x, y, a] of [
      [-159, 0, 0],
      [168, 0, 0],
      [0, -162, -90],
      [0, 169, 90],
    ])
      at(x, y, a, () => path('M-22 -29L26 0L-22 29Z', '#ffea57', ink, 9))
    for (const [x, y] of [
      [0, -261],
      [0, 269],
      [270, 0],
    ])
      sprite('off', x, y, 92)
    sprite('lamp', 0, 0, 237)
    path('M15 -75L-49 10H-7L-18 76L52 -17H8Z', ink)
  })
  for (const p of [
    [685, 127, 25],
    [1109, 442, 29],
    [702, 515, 17],
    [1128, 97, 16],
  ])
    glint(...p)
  title(
    ['FUSE', 'BOX', 435, 378],
    '#ffe047',
    '#c57113',
    'One tap. Can you light them all?',
  )
}
function reef(classic) {
  backdrop(classic ? '#24104b' : '#04264e', classic ? '#b54ad1' : '#00a7cb')
  for (let i = 0; i < 36; i++) {
    const x = 610 + ((i * 197) % 615),
      y = (i * 157) % 630,
      r = 5 + ((i * 13) % 24)
    dot(x, y, r, '#ddfcff34')
    dot(x - r * 0.3, y - r * 0.4, r * 0.2, '#ffffffa0')
  }
  if (classic) {
    Art.draw(c, 0, 731, 137, 105, 0.24)
    Art.draw(c, 0, 1058, 111, 102, -0.26)
    Art.draw(c, 3, 926, 386, 197, -0.11)
    Art.draw(c, 2, 1150, 540, 124, -0.32)
    Art.draw(c, 4, 700, 558, 110, 0.22)
    glint(893, 119, 32)
    glint(1133, 298, 20)
    title(
      ['GULP!', 'CLASSIC', 447, 522],
      '#ff94e6',
      '#aa3fbd',
      'Match two fish. Make a whale.',
    )
  } else {
    trail(
      'M580 682Q668 453 927 352L798 29',
      ['#001b48', '#0bdede', '#96fff1', '#fffad0'],
      [100, 78, 46, 15],
    )
    Art.draw(c, 0, 691, 504, 78, -0.31)
    Art.draw(c, 0, 816, 428, 83, 0.2)
    Art.draw(c, 1, 968, 303, 175, -0.17)
    crown(927, 107, -13)
    Art.draw(c, 2, 1148, 549, 112, -0.26)
    glint(716, 117, 26)
    glint(1020, 524, 22)
    title(
      ['GULP!', 'FRENZY', 447, 521],
      '#ffe04b',
      '#0588b9',
      'Eat. Rewind. Eat even more.',
    )
  }
}
async function render() {
  await characters()
  for (const [name, draw] of Object.entries({
    arcade: home,
    echo,
    vault,
    orbit,
    fuse,
    bounce,
    frenzy: () => reef(false),
    classic: () => reef(true),
  })) {
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 630
    c = canvas.getContext('2d')
    c.lineCap = c.lineJoin = 'round'
    draw()
    const a = document.createElement('a')
    a.download = name + '.png'
    a.href = canvas.toDataURL('image/png')
    a.append(canvas, 'Download ' + a.download)
    document.querySelector('main').append(a)
  }
  document.querySelector('#state').textContent =
    'Choose a poster to download its 1200 × 630 PNG.'
}
render().catch((error) => {
  document.querySelector('#state').textContent = error.message
  console.error(error)
})
