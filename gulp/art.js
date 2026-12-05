// Original illustrations. Bake the reef and each expression once.
const Art = (() => {
  const ink = '#112c49',
    cream = '#fff8dd',
    tau = 2 * Math.PI
  const colors = [
    '#ff83bd',
    '#ffda45',
    '#ff8539',
    '#61e69b',
    '#b78aff',
    '#ff5954',
    '#459bff',
    '#60e0df',
    '#91b9de',
    '#6992ff',
  ]
  const shade = [
    '#d84691',
    '#f49020',
    '#ec4921',
    '#17a88e',
    '#784ac8',
    '#cb2549',
    '#2151bf',
    '#258eb9',
    '#5069a5',
    '#4842ad',
  ]
  let c
  function shape(fill, stroke = ink, width = 5) {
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
  function oval(x, y, r, h, f, s = null, w = 4, rot = 0) {
    c.beginPath()
    c.ellipse(x, y, r, h, rot, 0, tau)
    shape(f, s, w)
  }
  function path(d, f, s = ink, w = 5) {
    const p = new Path2D(d)
    if (f) {
      c.fillStyle = f
      c.fill(p)
    }
    if (s) {
      c.lineWidth = w
      c.strokeStyle = s
      c.stroke(p)
    }
  }
  function mirror(fn) {
    for (const sign of [-1, 1]) {
      c.save()
      c.scale(sign, 1)
      fn()
      c.restore()
    }
  }
  function sprite(k, blink) {
    const el = document.createElement('canvas')
    el.width = el.height = 384
    c = el.getContext('2d')
    c.translate(192, 192)
    c.scale(1.6, 1.6)
    c.lineCap = c.lineJoin = 'round'
    const f = colors[k],
      s = shade[k],
      white = '#ffffff',
      light = '#ffffff70'
    const g = c.createLinearGradient(0, -95, 10, 96)
    g.addColorStop(0, f)
    g.addColorStop(0.62, f)
    g.addColorStop(1, s)
    if (k === 0) {
      for (let i = -2; i <= 2; i++)
        path(
          'M' + (i * 31 - 12) + ' 28 q-8 66 14 61 q14 -3 10 -27 l5 -34',
          i % 2 ? s : f,
        )
      path(
        'M-88 27C-98 -126 97 -126 88 27Q87 58 59 39Q37 66 14 42Q-4 65 -25 42Q-46 62 -62 39Q-87 54 -88 27Z',
        g,
      )
    } else {
      if (k === 1)
        for (let i = 0; i < 12; i++) {
          c.rotate(tau / 12)
          path('M-13 -80L0 -101L13 -80', f)
        }
      if (k === 2 || k === 6)
        path(
          'M-68 -7Q-128 -78 -107 -3Q-125 71 -67 24Z',
          k === 6 ? '#ffde42' : f,
        )
      if (k === 3)
        mirror(() => {
          oval(72, -35, 24, 37, s, ink, 5, 0.8)
          oval(54, 67, 21, 34, f, ink, 5, -0.6)
        })
      if (k === 4)
        for (let i = -2; i <= 2; i++)
          oval(i * 35, 80 - i * i * 6, 22, 20, f, ink, 5)
      if (k === 5)
        mirror(() => {
          for (let j = 0; j < 3; j++)
            oval(74, 20 + j * 19, 27, 9, s, ink, 4, j * 0.35)
          path('M67 -18Q40 -68 82 -87L84 -62L107 -78Q122 -29 67 -18Z', f)
        })
      if (k === 7) mirror(() => path('M50 -47Q90 -34 114 -76Q118 54 49 51', f))
      if (k === 8) path('M-36 -64Q-35 -99 10 -114L23 -71', s)
      if (k === 9)
        path(
          'M-68 21Q-125 -5 -114 -48Q-96 -50 -84 -36Q-89 -63 -65 -71L-52 -13',
          s,
        )
      const rx = [0, 86, 90, 84, 86, 84, 90, 84, 93, 96][k],
        ry = [0, 86, 86, 86, 85, 75, 89, 91, 89, 92][k]
      oval(0, 0, rx, ry, g, ink, 6)
      c.save()
      c.clip()
      if (k === 2) {
        path(
          'M-64 -95Q-28 -3 -64 96L-96 69Q-61 0 -97 -65ZM62 -92Q35 0 62 93L90 68Q64 0 91 -68Z',
          cream,
        )
        path('M-24 -92Q0 -43 24 -92', cream)
      }
      if (k === 6) path('M-99 -47Q-30 -110 103 -22Q3 -48 -63 -1L-94 47Z', ink)
      if ([1, 3, 6, 7, 8, 9].includes(k))
        oval(0, k === 8 ? 65 : 81, 86, k === 8 ? 75 : 64, cream)
      if (k === 9)
        for (let i = -3; i <= 3; i++)
          path('M' + i * 18 + ' 49v48', null, '#98b9d8', 2)
      if ([1, 3, 4, 7, 9].includes(k))
        for (const [x, y, r] of [
          [19, -53, 7],
          [37, -43, 5],
          [47, -57, 4],
          [-60, -22, 4],
        ])
          oval(x, y, r, r, k === 1 ? '#e38d25' : light)
      c.restore()
      if (k === 1 || k === 8) mirror(() => oval(86, 19, 15, 23, f, ink, 4, 0.9))
      if (k === 2 || k === 6 || k === 9)
        oval(-63, 29, 16, 22, k === 6 ? '#ffdf42' : f, ink, 4, -0.9)
      if (k === 3) path('M-56 65Q0 34 56 65M0 52V85', null, '#cca952', 3)
      if (k === 9) {
        path('M0 -87Q-4 -109 -25 -105M0 -87Q9 -115 27 -106', null, '#9bfaff', 7)
      }
    }
    oval(-36, -53, 18, 8, light, null, 0, -0.55)
    oval(-56, -37, 5, 5, light)
    c.translate([0, 0, 9, 0, 0, 0, 10, 0, 0, 9][k], k === 0 ? 0 : 4)
    mirror(() => {
      oval(47, 13, 12, 6, '#ff7296b8')
      if (blink) path('M22 -6q9 8 18 0', null, ink, 5)
      else {
        oval(31, -7, 9, 13, ink)
        oval(34, -12, 3.5, 4, white)
      }
    })
    if (k === 1) oval(0, 9, 7, 8, '#ff9c50', ink, 4)
    else if (k === 8)
      path('M-20 8Q0 14 20 8L11 24L4 15L-4 24L-10 15L-15 21Z', white, ink, 3)
    else if ([2, 4, 9].includes(k)) {
      path('M-13 7Q0 11 13 7Q10 34 -8 23Z', ink, ink, 3)
      oval(0, 20, 6, 3, '#ff8295')
    } else path('M-10 7Q0 21 10 7', null, ink, 5)
    return el
  }
  const sprites = colors.map((_, i) => [sprite(i, false), sprite(i, true)])
  function draw(ctx, k, x, y, r, angle = 0, blink = false) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.drawImage(sprites[k][+blink], -1.2 * r, -1.2 * r, 2.4 * r, 2.4 * r)
    ctx.restore()
  }
  function sea(canvas) {
    let seed = 2341
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const w = innerWidth,
      h = innerHeight,
      d = Math.min(devicePixelRatio, 2)
    canvas.width = w * d
    canvas.height = h * d
    c = canvas.getContext('2d')
    c.scale(d, d)
    c.lineCap = 'round'
    const g = c.createLinearGradient(0, 0, 0, h)
    ;['#119ab6', '#087b9e', '#07537f', '#07365f', '#081d41'].forEach((v, i) =>
      g.addColorStop(i / 4, v),
    )
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    const rays = c.createLinearGradient(0, 0, 0, h * 0.75)
    rays.addColorStop(0, '#94fff92c')
    rays.addColorStop(1, '#82faff00')
    for (let i = 0; i < 19; i++) {
      const x = rand() * w * 1.3,
        b = rand() * w * 0.07
      path(
        'M' + x + ' 0h' + b + 'l' + -h * 0.42 + ' ' + h + 'h' + -2 * b + 'Z',
        rays,
        null,
      )
    }
    for (let i = 0; i < 110; i++)
      oval(
        rand() * w,
        rand() * h * 0.05 - 10,
        rand() * 80,
        rand() * 6,
        '#adffff0b',
      )
    for (let group = 0; group < 5; group++) {
      c.save()
      c.translate(group % 2 ? w * 0.89 : w * 0.08, h * (0.16 + group * 0.13))
      c.scale(group % 2 ? -1 : 1, 1)
      for (let i = 0; i < 11; i++) {
        c.save()
        c.translate(rand() * w * 0.17 - 70, rand() * 85)
        const z = 0.25 + rand() * 0.62
        c.scale(z, z)
        path('M-10 0Q4 -13 19 0Q4 13 -10 2L-19 9V-9Z', '#00395747', null)
        c.restore()
      }
      c.restore()
    }
    for (let i = 0; i < 240; i++) {
      const x = rand() * w,
        y = rand() * h,
        r = rand() ** 5 * 8 + 1
      oval(x, y, r, r, '#adffff22', r > 3 ? '#befaff55' : null, 1)
      if (r > 3)
        oval(x - r * 0.35, y - r * 0.4, r * 0.19, r * 0.19, '#ffffff8a')
    }
    function coral(len, depth, color) {
      c.strokeStyle = color
      c.lineWidth = depth * 2.6
      c.beginPath()
      c.moveTo(0, 1)
      c.lineTo(0, -len)
      c.stroke()
      if (depth < 2) return
      c.translate(0, -len)
      for (const dir of [-1, 1]) {
        c.save()
        c.rotate(dir * (0.15 + rand() * 0.68))
        coral(len * (0.58 + rand() * 0.32), depth - 1, color)
        c.restore()
      }
    }
    for (let layer = 0; layer < 3; layer++)
      for (const side of [-1, 1]) {
        const base = ['#095077', '#063459', '#061d40'][layer]
        for (let i = 0; i < 40; i++) {
          const t = rand(),
            x = side < 0 ? t * w * 0.54 : w - t * w * 0.54,
            y = h * (0.56 + layer * 0.16 + t * 0.41 + rand() * 0.14)
          oval(x, y + 90, 45 + rand() * 95, 124, base)
          if (t > 0.69) continue
          c.save()
          c.translate(x, y)
          c.scale(side, 1)
          const z = (0.4 + rand()) * Math.min(h / 850, w / 720)
          c.scale(z, z)
          if (i % 3 === 0)
            coral(
              26,
              5,
              layer === 2
                ? ['#e85979', '#ff9566', '#9865bc'][(i % 5) % 3]
                : base,
            )
          else
            for (let j = -2; j <= 2; j++) {
              c.save()
              c.rotate(j * 0.25)
              c.scale(0.6 + rand(), 0.3 + rand())
              path(
                'M0 18C-48 -38 22 -78 -8 -166C48 -95 1 -55 19 7Z',
                layer === 2 ? ['#088997', '#07607a', '#154677'][i % 3] : base,
                null,
              )
              c.restore()
            }
          c.restore()
        }
      }
    // Foreground fans and branching coral frame the tank.
    for (const side of [-1, 1]) {
      c.save()
      c.translate(side < 0 ? 0 : w, h)
      c.scale(-side * Math.min(w / 1100, h / 740), Math.min(w / 1100, h / 740))
      for (const [x, y, size, color] of [
        [22, -26, 1.7, '#db4676'],
        [140, 8, 1.15, '#a26de5'],
        [70, 0, 1.3, '#ff805e'],
        [225, 30, 0.9, '#fa6584'],
      ]) {
        c.save()
        c.translate(x, y)
        c.scale(size, size)
        coral(26, 5, color)
        c.restore()
      }
      for (let j = 0; j < 42; j++) {
        c.save()
        c.translate(rand() * 265, 18)
        c.rotate(rand() * 1.8 - 0.9)
        c.scale(0.5 + rand(), 0.16 + rand() * 0.46)
        path(
          'M0 0Q-45 -65 0 -135Q36 -65 0 0',
          ['#055578', '#058b99', '#0a325b'][j % 3],
          null,
        )
        c.restore()
      }
      c.restore()
    }
  }
  return { sea, draw, colors }
})()
