import { V, Q, turn, yaw, along } from './art.js'
const ink = 0x1c2030,
  blue = 0x213662,
  navy = 0x192644,
  gold = 0xffbc28,
  cream = 0xfffaf0,
  boot = 0x222334
const uniforms = [
  // coat, trousers, hair, skin, accent, style
  [0x193262, 0x1c3159, 0x1d1b27, 0xffbb89, gold, 'guard'],
  [0xffa51e, 0x326094, 0x482832, 0xffb080, 0xf34a30, 'phones'],
  [0x375186, 0x222e50, 0x242032, 0xf5a873, 0xf33249, 'salary'],
  [0xe95870, 0x682f49, 0x62302a, 0xffc096, 0xffd75b, 'bob'],
  [0x148b87, 0x212443, 0x251e32, 0xdd8851, 0x95ead9, 'bun'],
  [0x3e4660, 0x242d48, 0x211c29, 0xffbc87, 0x47c5ff, 'glasses'],
  [0x8963e7, 0x402c64, 0x362033, 0xf59061, 0xfed338, 'bob'],
  [0x95bb3d, 0x2d4758, 0x873828, 0xffbf89, 0x394493, 'phones'],
  [0xe55c31, 0x2a293c, 0x241d2c, 0xca805c, 0xffd45e, 'bun'],
  [0x4c79be, 0x1e2d55, 0x5d3633, 0xffb789, 0x62ddc0, 'glasses'],
]
const parentUp = new V(0, 1, 0)
function tilt(a, b, angle) {
  return new Q().setFromUnitVectors(parentUp, new V().subVectors(b, a).normalize()).multiply(yaw(angle))
}
const lerp = (a, b, t) => new V().lerpVectors(a, b, t)

function face(b, u, t, panic, extra = false) {
  const [, , hair, skin, accent, style] = u
  const guard = style === 'guard',
    bob = style === 'bob' || style === 'bun'
  // Overlapping soft volumes give the characters a vinyl-figure silhouette.
  b.soft(skin, 0, 0, 0, 0.689, 0.637, 0.624)
  for (const s of [-1, 1]) {
    b.ball(skin, 0.337 * s, -0.024, -0.002, 0.135, 0.18, 0.124)
    if (!extra) b.dot(0xed8465, s * 0.372, -0.02, 0.04, 0.05, 0.083, 0.045)
  }
  b.soft(hair, 0, 0.084, -0.116, 0.733, 0.59, 0.524)
  b.soft(hair, 0, 0.23, -0.003, 0.742, 0.323, 0.654)
  if (guard) {
    b.soft(hair, 0, 0.025, -0.197, 0.676, 0.459, 0.386)
    for (const s of [-1, 1]) b.soft(hair, s * 0.326, 0.084, 0.093, 0.069, 0.235, 0.176)
    b.cylinder(0x101a2d, 0, 0.311, 0, 0.81, 0.164, 0.77)
    b.cylinder(0xfb3741, 0, 0.376, 0, 0.87, 0.05, 0.806)
    b.shape('coat', blue, 0, 0.46, 0, 0.956, 0.148, 0.91, turn(-0.052))
    b.ball(blue, 0, 0.526, 0, 0.95, 0.135, 0.905, turn(-0.052))
    b.cylinder(gold, 0, 0.252, 0, 0.832, 0.024, 0.802)
    b.soft(0x14192a, 0, 0.327, -0.37, 0.22, 0.07, 0.057)
    for (const s of [-1, 1]) b.dot(gold, s * 0.068, 0.327, -0.4, 0.032, 0.032, 0.017)
    b.ball(0x151d31, 0, 0.212, 0.313, 0.76, 0.074, 0.447, turn(0.118))
    b.ball(gold, 0, 0.235, 0.32, 0.694, 0.034, 0.316)
    b.ball(gold, 0, 0.372, 0.42, 0.148, 0.132, 0.029)
    b.dot(blue, 0, 0.375, 0.441, 0.067, 0.067, 0.018)
    for (const s of [-1, 1]) {
      b.soft(gold, s * 0.094, 0.386, 0.406, 0.127, 0.035, 0.025, turn(0, s * 0.15, s * 0.35))
      b.dot(gold, s * 0.39, 0.302, 0.117, 0.05, 0.06, 0.062)
    }
  } else if (bob) {
    b.soft(hair, 0, 0.097, -0.162, 0.794, 0.717, 0.553)
    for (const s of [-1, 1]) {
      b.ball(
        hair,
        0.325 * s,
        0.037,
        0.027,
        0.169,
        style === 'bun' ? 0.419 : 0.664,
        0.475,
        turn(0, 0, s * 0.084),
      )
      b.ball(hair, s * 0.119, 0.222, 0.241, 0.494, 0.238, 0.246, turn(0.2, 0, s * 0.36))
    }
    if (style === 'bun') {
      b.ball(hair, 0.145, 0.431, -0.118, 0.351, 0.353, 0.35)
      b.cylinder(accent, 0.139, 0.349, -0.116, 0.362, 0.063, 0.361)
    } else {
      b.soft(accent, 0.285, 0.169, 0.308, 0.112, 0.04, 0.039, turn(0, 0, -0.55))
      b.soft(accent, 0.302, 0.115, 0.298, 0.112, 0.033, 0.039, turn(0, 0, -0.55))
    }
  } else {
    b.ball(hair, -0.075, 0.229, 0.208, 0.581, 0.271, 0.313, turn(0, 0, 0.204))
    b.ball(hair, 0.233, 0.202, 0.16, 0.265, 0.255, 0.294, turn(0, 0, -0.255))
    for (const s of [-1, 1]) b.soft(hair, s * 0.317, 0.11, 0.08, 0.102, 0.235, 0.241)
    if (style === 'phones') {
      b.shape('rim', ink, 0, 0.097, -0.006, 0.874, 0.711, 0.72)
      for (const s of [-1, 1]) {
        b.soft(ink, s * 0.382, 0.011, 0.011, 0.148, 0.292, 0.277)
        b.ball(accent, s * 0.435, 0.02, 0.031, 0.119, 0.237, 0.248)
        b.dot(cream, s * 0.49, 0.02, 0.031, 0.024, 0.094, 0.1)
      }
    }
  }
  if (!extra && !guard && (panic || Math.cos(t * 3) > 0.86)) {
    const y = 0.19 + Math.sin(t * 7) * 0.053
    b.ball(0x59dffc, 0.384, y, 0.282, 0.088, 0.149, 0.095, turn(0, 0, 0.21))
    b.dot(0xe4ffff, 0.38, y + 0.028, 0.325, 0.025, 0.048, 0.017)
  }
  const blink = Math.cos(t * 2.35) > 0.996
  for (const s of [-1, 1]) {
    if (style === 'glasses') {
      b.shape('rim', ink, s * 0.155, 0.005, 0.327, 0.278, 0.235, 0.23)
      b.box(ink, 0, 0.018, 0.33, 0.079, 0.025, 0.02)
      b.box(ink, s * 0.29, 0.027, 0.215, 0.025, 0.03, 0.184, turn(0, s * -0.34))
    }
    b.dot(0x231e2b, s * 0.145, 0.002, 0.315, 0.054, blink ? 0.014 : 0.093, 0.028)
    if (!extra) {
      b.soft(hair, s * 0.145, 0.094, 0.315, 0.09, 0.024, 0.025, turn(0, 0, s * (panic ? 0.57 : 0.25)))
      b.dot(0xff866f, s * 0.207, -0.064, 0.311, 0.09, 0.036, 0.014)
    }
  }
  b.ball(0x632737, 0, -0.115, 0.315, panic ? 0.108 : 0.079, panic ? 0.119 : 0.047, 0.025)
  if (panic) b.dot(0xfd7781, 0, -0.144, 0.327, 0.065, 0.044, 0.014)
}

function jacket(b, u, extra = false) {
  const [coat, pants, , skin, accent, style] = u
  const guard = style === 'guard'
  const business = ['salary', 'glasses', 'guard'].includes(style)
  b.soft(pants, 0, -0.026, 0, 0.524, 0.27, 0.39)
  b.soft(coat, 0, 0.229, 0, 0.58, 0.551, 0.438)
  if (style === 'bob' || style === 'bun') {
    b.shape('skirt', pants, 0, -0.096, 0, 0.61, 0.33, 0.478)
    b.shape('rim', accent, 0, 0.424, 0, 0.616, 0.521, 0.78, turn(1.57))
    if (!extra) {
      b.soft(0x723e31, 0.025, 0.217, 0.22, 0.059, 0.619, 0.034, turn(0, 0, -0.68))
      b.soft(0x9c5034, -0.199, 0.035, 0.216, 0.261, 0.205, 0.135)
      b.dot(gold, -0.199, 0.048, 0.29, 0.041, 0.039, 0.017)
    }
  }
  if (business) {
    b.shape('coat', cream, 0, 0.399, 0.18, 0.274, 0.251, 0.117)
    b.soft(accent, 0, 0.291, 0.242, 0.077, 0.246, 0.034)
    b.soft(accent, 0, 0.407, 0.246, 0.095, 0.073, 0.047, turn(0, 0, 0.78))
    for (const s of [-1, 1]) {
      b.soft(coat, s * 0.114, 0.303, 0.208, 0.077, 0.329, 0.046, turn(0, 0, -s * 0.44))
      if (guard) {
        b.soft(gold, s * 0.249, 0.478, 0, 0.107, 0.041, 0.265)
        for (let i = 0; i < 3; i++) b.dot(gold, s * 0.094, 0.235 - i * 0.08, 0.22, 0.034, 0.034, 0.025)
      }
    }
    if (guard) {
      b.soft(0x14203d, 0, 0.04, 0, 0.589, 0.079, 0.46)
      b.soft(gold, 0, 0.04, 0.231, 0.135, 0.08, 0.019)
      b.soft(blue, 0, 0.269, -0.21, 0.433, 0.165, 0.044)
      // Wing insignia on the uniform back.
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++)
          b.soft(
            gold,
            s * (0.101 - i * 0.01),
            0.31 - 0.032 * i,
            -0.236,
            0.13 - i * 0.024,
            0.022,
            0.018,
            turn(0, 0, s * 0.08),
          )
      b.shape('rim', gold, 0, 0.272, -0.237, 0.101, 0.101, 0.104)
      b.dot(gold, 0, 0.272, -0.24, 0.043, 0.043, 0.017)
    } else b.soft(cream, 0.162, 0.287, 0.229, 0.11, 0.05, 0.023)
  } else if (style === 'phones') {
    b.ball(coat, 0, 0.425, -0.15, 0.643, 0.292, 0.382)
    b.soft(accent, 0, 0.203, -0.261, 0.43, 0.47, 0.222)
    b.soft(ink, 0, 0.128, -0.36, 0.355, 0.21, 0.093)
    for (const s of [-1, 1]) {
      b.soft(cream, s * 0.069, 0.334, 0.222, 0.023, 0.163, 0.028)
      b.soft(accent, s * 0.218, 0.3, 0.202, 0.058, 0.398, 0.033)
    }
  }
  b.cylinder(skin, 0, 0.508, 0, 0.237, 0.267, 0.233)
}

// Passing commuters have distinct outfits and a pair of yellow chevrons
// pointing across the platform, so they read differently from the queue.
const passers = [
  [0xff622a, 0x243b52, 0x38222a, 0xffbc8b, 0x1762a9, 'phones'],
  [0xffde55, 0x493d72, 0x4d3025, 0xf6a37a, 0xff6241, 'bob'],
  [0xebe8dd, 0x273b58, 0x201e2b, 0xf5b070, 0xf13846, 'glasses'],
  [0x1f87cc, 0x183757, 0x241d2c, 0xd18c60, 0xd9f441, 'bun'],
]
export function drawPerson(b, d, time, variant = 0) {
  const u = d.passing
    ? passers[(d.id + variant + 3) % passers.length]
    : uniforms[d.player ? 0 : 1 + ((d.id + variant) % 9)]
  const [coat, pants, , skin, , style] = u
  const guard = d.player
  const bodyQ = tilt(d.hip, d.chest, d.yaw)
  const headQ = tilt(d.chest, d.head, d.yaw + 0.068 * Math.sin(time * 3 + d.id))
  b.at(d.hip, bodyQ, () => jacket(b, u))
  b.at(d.head, headQ, () => face(b, u, time + d.id * 1.3, d.limp > 0 || d.speed > 1.8))
  for (const { s, shoulder, elbow, hand } of d.arms) {
    const cuff = lerp(elbow, hand, 0.85)
    b.line(coat, shoulder, elbow, 0.202)
    b.ball(coat, shoulder.x, shoulder.y, shoulder.z, 0.209, 0.207, 0.211)
    b.ball(coat, elbow.x, elbow.y, elbow.z, 0.2, 0.2, 0.2)
    b.line(coat, elbow, cuff, 0.18)
    if (guard) {
      b.line(gold, lerp(elbow, hand, 0.56), lerp(elbow, hand, 0.65), 0.194)
      b.line(cream, lerp(elbow, hand, 0.76), lerp(elbow, hand, 0.97), 0.202)
      if (s > 0) b.line(0xf6373c, lerp(shoulder, elbow, 0.32), lerp(shoulder, elbow, 0.74), 0.217)
    } else if (style === 'salary' || style === 'glasses') b.line(cream, cuff, lerp(elbow, hand, 0.97), 0.17)
    const glove = guard ? cream : skin
    b.ball(
      glove,
      hand.x,
      hand.y,
      hand.z,
      guard ? 0.252 : 0.21,
      guard ? 0.284 : 0.227,
      guard ? 0.229 : 0.21,
      along(elbow, hand),
    )
    b.at(hand, bodyQ, () => {
      b.ball(glove, -s * 0.084, 0.02, 0.055, 0.118, 0.15, 0.117)
      if (style === 'salary' && s === 1) {
        b.shape('rim', boot, 0.027, -0.121, 0, 0.214, 0.245, 0.224, yaw(Math.PI / 2))
        b.soft(0x613326, 0.027, -0.259, 0, 0.169, 0.29, 0.432)
        b.soft(0xa06239, 0.12, -0.25, 0, 0.021, 0.035, 0.403)
      }
    })
  }
  for (const { s, knee, foot } of d.legs) {
    const start = new V(s * 0.129, 0, 0).applyQuaternion(bodyQ).add(d.hip)
    const socks = style === 'bob' || style === 'bun'
    b.line(pants, start, knee, 0.215)
    b.ball(pants, knee.x, knee.y, knee.z, 0.21, 0.21, 0.21)
    b.line(socks ? ink : pants, knee, foot, 0.19)
    b.at(foot, yaw(d.yaw + s * 0.096), () => {
      b.soft(boot, 0, -0.012, 0.052, 0.247, 0.206, 0.37)
      b.soft(guard ? 0x101625 : style === 'phones' ? cream : ink, 0, -0.088, 0.054, 0.251, 0.068, 0.381)
    })
  }
}

export function extra(b, n, x, z, q, height) {
  const u = uniforms[1 + (n % 9)]
  b.at(new V(x, 0.65 + height, z), yaw(q), () => {
    jacket(b, u, true)
    for (const s of [-1, 1]) {
      b.soft(u[0], s * 0.285, 0.236, 0, 0.2, 0.524, 0.236)
      b.soft(u[1], s * 0.129, -0.475, 0, 0.226, 1, 0.28)
    }
    b.at(new V(0.048 * Math.sin(n), 0.82, 0.012), turn(0.038, 0, 0.1 * Math.cos(n)), () =>
      face(b, u, n + 0.34, false, true),
    )
  })
}

// Separate palette for the standing crowd, to keep a newly boarded
// commuter recognisable even among people with the same haircut.
const residents = [
  [0x73548f, 0x322c47, 0x39212c, 0xf4a674, 0xe39af1, 'bun'],
  [0x28738b, 0x22334b, 0x332332, 0xffbc8b, 0xf6a327, 'glasses'],
  [0xf8ac60, 0x874934, 0x79382b, 0xffbc86, 0xb32e36, 'bob'],
  [0xbf3961, 0x39324a, 0x2c1726, 0xe08b52, 0xffdf82, 'bun'],
  [0xdce9f1, 0x253851, 0x282232, 0xffb693, 0x1c5287, 'salary'],
  [0x4d8759, 0x1e363e, 0x211c23, 0xfdac6e, 0x243b59, 'phones'],
  [0x424365, 0x272944, 0x4a2d22, 0xd78f66, 0xe64142, 'salary'],
  [0xca664b, 0x642e3e, 0x241e31, 0xf1b792, 0xc3ebeb, 'bob'],
]
export function drawCabin(b, cabin, time, index) {
  b.begin()
  for (const r of cabin.riders) {
    const { slot: i, row, x, z, lean, strain } = r
    const n = i * 5 + row * 2 + index * 3
    const u = residents[(i + 3 * row + index * 2) % residents.length]
    const phase = n * 1.93 + row * 0.43
    const swaying = Math.sin(time * 2.7 + phase)
    const side = i % 2 === 0 ? -1 : 1
    const twist = 0.25 * Math.sin(phase) + 0.055 * swaying + 0.19 * lean
    const height = 0.617 + 0.16 * row + 0.098 * Math.cos(phase) + 0.016 * swaying - 0.043 * strain
    const angle = lean + 0.045 * swaying + side * 0.06 * strain
    const pelvis = new V(x, height, z)
    const torso = turn(-0.09 * strain, twist, angle)
    const feet = yaw(twist)
    for (const s of [-1, 1]) {
      const hip = new V(s * 0.123, 0, 0).applyQuaternion(torso).add(pelvis)
      const foot = new V(s * 0.139, -height + 0.074, 0.009).applyQuaternion(feet).add(pelvis)
      b.line(u[1], hip, foot, 0.218)
      b.soft(boot, foot.x, 0.061, foot.z + 0.031, 0.23, 0.157, 0.304, feet)
    }
    b.at(pelvis, torso, () => {
      jacket(b, u, true)
      for (const s of [-1, 1]) {
        const shoulder = new V(s * 0.255, 0.417, 0.027)
        const elbow = new V(s * 0.3, 0.186, 0.173)
        const hand = new V(s * 0.2, 0.365 + strain * 0.115, 0.302)
        if (s === side && (i + row) % 3 === 1) {
          // A few riders are still reaching for the overhead straps.
          elbow.set(s * 0.357, 0.777, 0.144)
          hand.set(s * 0.318, 1.114 + strain * 0.058, 0.21)
        } else if (s !== side) {
          hand.set(s * 0.134, 0.291 + strain * 0.095, 0.267)
        }
        b.line(u[0], shoulder, elbow, 0.174)
        b.ball(u[0], elbow.x, elbow.y, elbow.z, 0.176, 0.175, 0.176)
        b.line(u[0], elbow, hand, 0.166)
        b.ball(u[3], hand.x, hand.y, hand.z, 0.171, 0.19, 0.171)
      }
      const panic = strain > 0.34 || (row === 0 && i % 3 === 2)
      b.at(
        new V(0.024 * swaying, 0.827, -0.013),
        turn(
          0.04 + strain * 0.16,
          0.1 * Math.cos(phase + time * 1.4),
          side * (0.138 + 0.099 * strain) + 0.043 * swaying,
        ),
        () => {
          face(b, u, time + phase, panic, row > 0)
        },
      )
    })
  }
  b.end()
}
