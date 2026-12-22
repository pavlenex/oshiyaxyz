import * as T from 'three'
import { Batch, V, turn, paint, decal } from './art.js'
import { extra } from './people.js'
import { DOOR } from './physics.js'

const metal = 0xc5cfd4,
  light = 0xe0e7e8,
  trim = 0x465767,
  seal = 0x202c3b,
  green = 0x70c832,
  amber = 0xffb514
const flat = turn(-Math.PI / 2)
const font = '"Hiragino Kaku Gothic ProN","Yu Gothic","Noto Sans CJK JP",sans-serif'
function type(g, msg, x, y, size, c, align = 'center', family = font) {
  g.fillStyle = c
  g.textAlign = align
  g.textBaseline = 'middle'
  g.font = '900 ' + size + 'px ' + family
  g.fillText(msg, x, y)
}
function rect(g, c, x, y, w, h) {
  g.fillStyle = c
  g.fillRect(x, y, w, h)
}

function paving(g, w, h) {
  let n = 147
  function rand() {
    n = (n * 16807) % 2147483647
    return n / 2147483647
  }
  rect(g, '#81838b', 0, 0, w, h)
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 10; j++) {
      const x = i * 128,
        y = j * 128
      const l = rand() * 6
      rect(g, '#e1e3df', x + 1, y + 1, 126.7, 126.7)
      rect(g, 'hsl(215,9%,' + (68 + l) + '%)', x + 2.6, y + 2.6, 125.5, 125.5)
      for (let k = 0; k < 200; k++) {
        rect(
          g,
          rand() < 0.5 ? '#ffffff28' : '#22263816',
          x + rand() * 127,
          y + rand() * 127,
          rand() * 3,
          rand() * 1.7,
        )
      }
    }
  // White queue lines, recessed tile edges and boarding arrows.
  for (let i = -1; i <= 1; i++) {
    const cx = w / 2 + 894 * i
    for (const s of [-1, 1]) {
      const x = cx + s * 205
      rect(g, '#fdfcf3', x - 4, 279, 8, 426)
      rect(g, '#fdfcf3', x - 4, 704, s * 82, 8)
      for (let j = 0; j < 6; j++) rect(g, '#fdfcf3', x + 76 * s, 726 + 43 * j, 8, 23)
      g.save()
      g.translate(cx + s * 142, 342)
      g.fillStyle = '#fffbec'
      g.beginPath()
      for (const [a, b] of [
        [0, 0],
        [36, 42],
        [13, 42],
        [13, 88],
        [-13, 88],
        [-13, 42],
        [-36, 42],
      ])
        g.lineTo(a, b)
      g.fill()
      g.restore()
    }
    rect(g, '#f8f6e8', cx - 422, 276, 175, 8)
    rect(g, '#f8f6e8', cx + 247, 276, 175, 8)
    for (let j = -4; j <= 4; j++) rect(g, '#fffaef', cx + j * 28 - 8, 292, 16, 6)
    if (i === 0)
      for (const s of [-1, 1]) {
        g.save()
        g.translate(cx + s * 321, 363)
        rect(g, '#365972', -44, -42, 88, 84)
        type(g, '3', 0, 2, 61, 'white')
        g.restore()
      }
  }
  rect(g, '#faf6e9', 0, 68, w, 14)
  rect(g, '#b2402a', 0, 61, w, 6)
  for (let i = 0; i < 96; i++) rect(g, '#7c8290', i * 22, 18, 14, 13)
}
function poster(g, w, h, i) {
  const pool = [
    ['#ff5548', '#fff0ad', '東京', 'TOKYO'],
    ['#18aabc', '#fff7db', '旅へ', 'JAPAN'],
    ['#6453ae', '#fff0d3', '夏祭り', 'SUMMER'],
    ['#ffc332', '#293648', '珈琲', 'COFFEE'],
  ]
  const [col, ink, jp, en] = pool[i % 4]
  rect(g, col, 0, 0, w, h)
  g.fillStyle = ink
  g.beginPath()
  g.arc(w * 0.55, h * 0.29, w * 0.31, 0, 7)
  g.fill()
  g.fillStyle = '#294563'
  g.beginPath()
  g.moveTo(0, h * 0.48)
  g.lineTo(w * 0.39, h * 0.205)
  g.lineTo(w, h * 0.48)
  g.fill()
  type(g, jp, w * 0.5, h * 0.68, 62, ink)
  type(g, en, w * 0.5, h * 0.878, 26, ink)
}

export function buildStation(platform) {
  let b = new Batch(platform, false)
  const floor = paint(2048, 1280, paving)
  floor.wrapS = T.RepeatWrapping
  floor.repeat.x = 3
  decal(platform, floor, 0, 0.002, 5.08, 48, 10, flat, false)
  b.box(0x747c8a, 0, -0.115, 5.075, 48, 0.22, 10)
  b.box(0x394659, 0, -0.14, -0.01, 42, 0.22, 0.21)
  b.box(0xb7bdc2, 0, -0.012, 0.135, 42, 0.035, 0.206)
  b.box(0x505664, 0, 0.003, 0.138, 42, 0.009, 0.019)
  // High-contrast platform strip with tactile studs.
  for (let i = -16; i < 16; i++) {
    const x = (i + 0.5) * 0.581
    b.round(0xffbe13, x, 0.015, 1.66, 0.576, 0.043, 0.585)
    for (let r = -2; r <= 2; r++)
      for (let j = -2; j <= 2; j++) {
        b.shape('rod', 0xffd030, x + j * 0.114, 0.049, 1.66 + r * 0.114, 0.071, 0.029, 0.071)
      }
  }
  for (const s of [-1, 1]) {
    b.box(amber, s * 15, 0.014, 1.66, 11.42, 0.041, 0.585)
    for (let j = 0; j < 20; j++) b.box(0x8e96a4, s * (j + 0.5) * 0.9, 0.005, 0.461, 0.015, 0.008, 0.349)
  }

  // Platform canopy, exposed beams and luminous tubes.
  b.box(0x647387, 0, 5.46, -5, 42, 0.26, 13)
  for (let i = -7; i <= 7; i++) {
    b.box(0x434d5b, i * 2.7, 5.12, -4.75, 0.18, 0.55, 12)
    b.box(0x86909b, i * 2.7, 4.87, -4.75, 0.4, 0.074, 12)
    for (let j = 0; j < 2; j++) b.box(0x9ca9ac, i * 2.7 + 1.35, 5.18, 0.5 + j * 1.6, 2.52, 0.086, 0.061)
  }
  b.box(0x364654, 0, 4.83, 1.34, 40, 0.44, 0.28)
  b.box(0x889299, 0, 4.62, 1.34, 40, 0.081, 0.424)
  b.box(0x253343, 0, 4.405, -0.86, 40, 0.13, 0.311)
  for (let i = -5; i < 6; i++) {
    b.box(0x8b9b9f, i * 3.4, 4.26, -0.86, 3.26, 0.158, 0.38)
    b.glow(0xfffde3, i * 3.4, 4.17, -0.86, 3.12, 0.104, 0.352)
    b.box(0x2d3e53, i * 3.4, 4.52, -2.16, 0.19, 1.5, 0.2)
  }
  for (let k = 0; k < 3; k++) b.box(0x354152, 0, 4.07 + k * 0.17, -2.21, 46, 0.045, 0.045)

  b.end()
  // Everything from the floor of the car to the destination signs
  // travels together, independently of the platform and its canopy.
  const scene = new T.Group()
  platform.add(scene)
  b = new Batch(scene, false)
  // Interior. A second row of heads peeks up behind the standing commuters.
  b.box(0x435861, 0, -0.064, -1.7, 40, 0.093, 3.36)
  b.box(0xe4ddca, 0, 1.62, -3.36, 40, 3.38, 0.122)
  b.box(0xe7e4dd, 0, 3.05, -1.68, 40, 0.14, 3.36)
  b.glow(0xffffeb, 0, 2.94, -2.8, 40, 0.081, 0.36)
  for (let i = -4; i < 5; i++) {
    b.round(0x6a6d6a, i * 2.82, 1.73, -3.23, 2.73, 1.35, 0.105)
    b.round(0x6c8899, i * 2.82, 1.73, -3.161, 2.58, 1.197, 0.065)
    b.box(0x38435b, i * 2.82, 1.47, -3.116, 2.55, 0.059, 0.042)
    const ad = paint(256, 308, (g, w, h) => poster(g, w, h, i + 4))
    decal(scene, ad, i * 1.36 + 0.5, 2.618, -2.908, 0.494, 0.581)
    b.box(0x999e9e, i * 1.36 + 0.5, 2.628, -2.933, 0.54, 0.631, 0.031)
  }
  b.box(0x203951, 0, 0.263, -3.18, 40, 0.475, 0.28)
  for (let i = 0; i < 2; i++) {
    const z = -0.59 - i * 1.52
    b.line(0x99a9b0, new V(-15, 2.795, z), new V(15, 2.795, z), 0.057)
    for (let j = -15; j <= 15; j++) {
      const x = j * 0.63 + i * 0.27
      b.box(0xe0dfca, x, 2.658, z, 0.07, 0.279, 0.034)
      b.box(0x726c65, x, 2.771, z, 0.091, 0.085, 0.064)
      b.shape('rim', 0xfff8dd, x, 2.417, z, 0.24, 0.263, 0.36, turn(0, 0.27, 0))
    }
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      b.cylinder(0x91a3a8, s * (1.59 + j * 2.1), 1.39, -0.61, 0.062, 2.8, 0.062)
      b.cylinder(0xffa021, s * (1.59 + j * 2.1), 1.45, -0.61, 0.071, 0.56, 0.071)
    }
  }
  const vignette = paint(512, 512, (g, w, h) => {
    const shade = g.createLinearGradient(0, 0, 0, h)
    shade.addColorStop(0, '#1b24396e')
    shade.addColorStop(0.24, '#1b244111')
    shade.addColorStop(0.54, '#19223c31')
    shade.addColorStop(1, '#0e2031d0')
    rect(g, shade, 0, 0, w, h)
  })
  decal(scene, vignette, 0, 1.46, -2.38, 34, 2.95, null, true, true)
  const crowd = new Batch(scene, false, true)
  // Stagger the back rows so faces fill the gaps at the windows. The
  // residents nearest the door are simulated and rendered separately.
  for (let j = -6; j <= 6; j++)
    extra(crowd, j + 23, j * 0.721, -2.99, 0.32 * Math.sin(j), 0.45 + 0.09 * Math.sin(j * 2.7))
  for (const s of [-1, 1]) {
    for (let j = 0; j < 8; j++) {
      extra(
        crowd,
        j * 2 + (s + 1) / 2 + 1,
        s * (2.5 + j * 0.748),
        -0.61 - 0.05 * (j % 2),
        -0.41 * s * Math.sin(j),
        0.08 + 0.1 * Math.sin(j * 4 + s),
      )
      if (j > 0)
        extra(
          crowd,
          (j + 7) * 3 + (s + 1) / 2,
          s * (2.12 + j * 0.748),
          -1.53,
          0.24 * s * Math.sin(j + 1),
          0.34 + 0.1 * Math.sin(j * 2 + s),
        )
    }
  }
  crowd.end()

  // Brushed silver bodywork and the apple-green line livery.
  b.box(trim, 0, 3.514, -1.4, 39, 0.32, 2.81)
  b.round(0x8d999e, 0, 3.68, -1.44, 38, 0.282, 2.52)
  b.box(light, 0, 3.254, -0.125, 39, 0.72, 0.28)
  b.box(0x91a1ac, 0, 3.622, -0.14, 39, 0.06, 0.297)
  b.box(green, 0, 3.467, 0.032, 39, 0.139, 0.032)
  b.box(0x509b29, 0, 3.398, 0.035, 39, 0.034, 0.033)
  b.box(0xf6faf6, 0, 3.554, 0.027, 39, 0.021, 0.033)
  const glass = paint(512, 256, (g, w, h) => {
    const gradient = g.createLinearGradient(0, 0, 0, h)
    gradient.addColorStop(0, '#1c394bd2')
    gradient.addColorStop(0.24, '#24436085')
    gradient.addColorStop(0.73, '#22385393')
    gradient.addColorStop(1, '#24394eb8')
    rect(g, gradient, 0, 0, w, h)
    g.transform(1, 0, -0.67, 1, 100, 0)
    rect(g, '#bcf3ff32', 94, 0, 104, h)
    rect(g, '#c7edff30', 209, 0, 23, h)
    rect(g, '#c7edff23', 454, 0, 24, h)
  })
  for (const s of [-1, 1]) {
    const x = s * (DOOR + 8)
    b.box(metal, x, 0.558, -0.137, 16, 1.117, 0.274)
    b.box(0x92a0a9, x, 0.128, 0.015, 16, 0.224, 0.056)
    b.box(trim, x, 0.026, 0.032, 16, 0.057, 0.046)
    b.box(0xa6b3be, x, 0.293, 0.015, 16, 0.046, 0.026)
    b.box(green, x, 0.735, 0.019, 16, 0.456, 0.036)
    b.box(0x459330, x, 0.542, 0.031, 16, 0.086, 0.024)
    b.box(0x9fdc4c, x, 0.982, 0.021, 16, 0.045, 0.032)
    b.box(light, x, 2.782, -0.134, 16, 0.42, 0.269)
    for (let j = 0; j < 5; j++) {
      const cx = (3.966 + j * 3.53) * s
      b.box(metal, cx - s * 1.765, 1.91, -0.139, 0.79, 2.042, 0.266)
      b.box(light, cx - s * 1.76, 1.9, -0.002, 0.575, 1.985, 0.022)
      // Thin rounded frame made of four rails so the crowd remains visible.
      for (const side of [-1, 1]) {
        b.round(seal, cx + side * 1.431, 1.843, -0.034, 0.162, 1.635, 0.218)
        b.round(seal, cx, 1.843 + side * 0.766, -0.031, 2.967, 0.127, 0.218)
        b.box(0x647582, cx, 1.843 + side * 0.833, 0.046, 2.941, 0.031, 0.067)
        b.box(0x8c9ca2, cx + side * 1.52, 1.843, 0.025, 0.033, 1.53, 0.1)
      }
      b.box(trim, cx, 2.212, 0.049, 2.845, 0.043, 0.067)
      b.box(0x9dabb2, cx, 2.225, 0.083, 2.845, 0.022, 0.021)
      decal(scene, glass, cx, 1.843, 0.012, 2.814, 1.466, null, true, true)
      b.box(0x71838f, cx + s * 1.757, 1.74, 0.026, 0.019, 3.456, 0.02)
    }
    b.box(light, s * 1.954, 1.933, -0.135, 0.535, 1.869, 0.282)
    b.box(trim, DOOR * s, 1.465, -0.09, 0.105, 2.929, 0.395)
    b.box(amber, (DOOR + 0.01) * s, 1.484, 0.117, 0.059, 2.833, 0.044)
    b.box(0x82919c, s * 1.804, 1.475, 0.025, 0.025, 2.946, 0.042)
    b.round(0x343e4a, s * 1.848, 3.141, 0.053, 0.374, 0.221, 0.095)
    b.glow(0xff5532, s * 1.848, 3.142, 0.107, 0.298, 0.137, 0.04)
    const sticker = paint(128, 168, (g, w, h) => {
      rect(g, '#fffced', 0, 0, w, h)
      rect(g, '#e74421', 4, 4, w - 8, 47)
      type(g, '注意', 64, 28, 34, 'white')
      type(g, '!', 64, 111, 85, '#252938')
    })
    decal(scene, sticker, s * 1.99, 1.574, 0.057, 0.193, 0.25)
  }
  b.box(seal, 0, 2.927, -0.08, 3.39, 0.104, 0.395)
  b.glow(0xffffdb, 0, 2.86, -0.124, 3.173, 0.063, 0.17)
  b.box(metal, 0, 0.007, -0.059, 3.325, 0.028, 0.245)
  b.box(amber, 0, 0.018, -0.064, 3.319, 0.026, 0.113)

  const panel = paint(512, 512, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#2c415939')
    sky.addColorStop(0.145, '#fffae621')
    sky.addColorStop(0.26, '#ffffff00')
    sky.addColorStop(0.62, '#47769620')
    sky.addColorStop(0.69, '#1c346133')
    sky.addColorStop(0.78, '#ffffe004')
    sky.addColorStop(0.92, '#18214a25')
    sky.addColorStop(1, '#0613297a')
    rect(g, sky, 0, 0, w, h)
    for (let i = 0; i < 512; i += 2) rect(g, i % 6 === 0 ? '#ffffff0d' : '#43496908', 0, i, w, 1)
  })
  for (const s of [-1, 1]) {
    decal(scene, panel, s * (DOOR + 7.035), 1.81, 0.086, 14, 3.588, null, true, true)
    for (let j = 0; j < 3; j++) {
      const x = s * (2.09 + j * 3.53)
      for (let k = 0; k < 3; k++) {
        b.dot(trim, x + k * 0.061, 0.334, 0.036, 0.027, 0.027, 0.023)
        b.box(0x516071, x, 0.234 - k * 0.04, 0.055, 0.229, 0.02, 0.034)
      }
    }
  }
  const destination = paint(768, 132, (g, w, h) => {
    rect(g, '#15222d', 0, 0, w, h)
    rect(g, '#82cf39', 15, 12, 113, 108)
    type(g, 'OS', 71, 71, 62, '#1a3030')
    type(g, '押し屋線', 276, 70, 61, '#ebffb7')
    type(g, 'Oshiya Line', 579, 71, 49, '#f7faf4')
    for (let x = 0; x < w; x += 5) rect(g, '#19263248', x, 0, 1, h)
    for (let y = 0; y < h; y += 5) rect(g, '#19263248', 0, y, w, 1)
  })
  b.round(seal, -3.806, 3.012, 0.044, 2.757, 0.508, 0.102)
  decal(scene, destination, -3.806, 3.015, 0.104, 2.625, 0.436)
  const carriage = paint(420, 156, (g, w, h) => {
    rect(g, '#28435b', 0, 0, 132, h)
    type(g, '3', 66, 84, 119, '#ffffff')
    rect(g, '#1e70b3', 150, 0, 270, h)
    type(g, '優先席', 285, 53, 61, '#ffffff')
    type(g, 'PRIORITY SEAT', 285, 119, 30, '#ffffff')
  })
  decal(scene, carriage, 3.159, 3.025, 0.075, 1.25, 0.443, null, true, true)
  const plate = paint(440, 160, (g, w, h) => {
    rect(g, '#23313f', 0, 0, w, h)
    type(g, '快速', 98, 85, 67, '#ffa927')
    type(g, 'EXPRESS', 306, 84, 45, '#ffbc42')
  })
  b.round(trim, 4.655, 3.035, 0.051, 1.367, 0.46, 0.081)
  decal(scene, plate, 4.655, 3.035, 0.104, 1.291, 0.404)
  const stationSign = paint(920, 146, () => {})
  b.round(0x263344, 0, 3.19, 0.082, 3.115, 0.468, 0.185)
  decal(scene, stationSign, 0, 3.19, 0.181, 3.013, 0.42)
  function label(level) {
    const g = stationSign.image.getContext('2d')
    rect(g, '#142131', 0, 0, 920, 146)
    type(g, level.kanji, 427, 79, 99, '#ffb239', 'right')
    type(g, level.station, 469, 82, 72, '#fff8df', 'left', 'sans-serif')
    for (const side of [-1, 1])
      for (let i = 0; i < 2; i++) {
        const x = 460 + side * (421 - 41 * i)
        g.strokeStyle = i === 0 ? '#84cd49' : '#baff6c'
        g.lineWidth = 15
        g.beginPath()
        g.moveTo(x, 43)
        g.lineTo(x - side * 24, 73)
        g.lineTo(x, 103)
        g.stroke()
      }
    for (let y = 2; y < 146; y += 6) rect(g, '#131f3540', 0, y, 920, 1.8)
    stationSign.needsUpdate = true
  }
  b.end()
  const doors = new Batch(scene)
  function slide(f) {
    doors.begin()
    if (f === 0) {
      doors.end()
      return
    }
    for (const s of [-1, 1]) {
      // Trim the sliding panels at the door pockets so they cannot flash
      // through an adjacent window as they leave the wall.
      const width = DOOR * f,
        edge = DOOR - width,
        cx = s * (edge + width / 2)
      doors.box(metal, cx, 1.456, -0.185, width, 2.898, 0.106)
      const windowWidth = Math.min(1.242, width - 0.2)
      if (windowWidth > 0)
        doors.round(seal, s * (edge + 0.2 + windowWidth / 2), 1.876, -0.12, windowWidth, 1.507, 0.057)
      const inset = Math.min(1.099, width - 0.27)
      if (inset > 0) doors.round(0x405e71, s * (edge + 0.27 + inset / 2), 1.876, -0.082, inset, 1.389, 0.031)
      doors.box(green, cx, 0.754, -0.096, width, 0.455, 0.072)
      doors.box(0x489e2b, cx, 0.539, -0.096, width, 0.083, 0.061)
      doors.box(amber, s * (edge + 0.081), 1.458, -0.079, 0.077, 2.832, 0.051)
      doors.box(seal, s * (edge + 0.019), 1.458, -0.078, 0.047, 2.856, 0.051)
    }
    doors.end()
  }
  return { slide, label, train: scene }
}
