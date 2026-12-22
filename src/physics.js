// Fixed-step position-based dynamics. Every point has a collision sphere and
// an inverse mass. A powered pose competes with inertia and contact constraints.
import { Vector3 as V } from 'three'
export const DT = 1 / 60
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
export const DOOR = 1.65
const gravity = 15
const vec = new V()

class Joint extends V {
  constructor(x, y, z, r, mass) {
    super(x, y, z)
    this.radius = r
    this.w = 1 / mass
    this.v = new V()
    this.prev = new V(x, y, z)
  }
}
function stick(a, b, length, stiffness) {
  vec.subVectors(b, a)
  const dist = vec.length()
  if (dist < 1e-6) return
  const factor = (stiffness * (1 - length / dist)) / (a.w + b.w)
  a.addScaledVector(vec, factor * a.w)
  b.addScaledVector(vec, -factor * b.w)
}

export class Puppet {
  constructor(id, x, z, angle) {
    this.id = id
    this.player = id === -1
    this.previousYaw = this.solvedYaw = this.yaw = angle
    this.limp = 0
    this.phase = id * 2.4
    this.reach = 0
    this.brace = 0
    this.phoneTarget = null
    this.bend = 0
    this.boarded = false
    this.joints = []
    this.bones = []
    this.arms = []
    this.legs = []
    this.walk = 0
    this.time = 0
    this.sway = 0
    this.speed = 0
    const make = (dx, y, dz, r, m) => {
      const j = new Joint(
        x + dx * Math.cos(angle) + dz * Math.sin(angle),
        y,
        z + dz * Math.cos(angle) - dx * Math.sin(angle),
        r,
        m,
      )
      this.joints.push(j)
      return j
    }
    const link = (a, b, k = 1) => this.bones.push([a, b, a.distanceTo(b), k])
    const hip = (this.hip = make(0, 0.66, 0, 0.244, 3))
    const chest = (this.chest = make(0, 1.08, 0, 0.268, 2.4))
    const head = (this.head = make(0, 1.47, 0, 0.342, 1.7))
    link(hip, chest)
    link(chest, head)
    link(hip, head, 0.35)
    for (const s of [-1, 1]) {
      const shoulder = make(s * 0.263, 1.085, 0, 0.115, 1)
      const elbow = make(s * 0.37, 0.815, 0.07, 0.111, 0.68)
      const hand = make(s * 0.39, 0.555, 0.2, 0.127, 0.53)
      this.arms.push({
        s,
        shoulder,
        elbow,
        hand,
        upper: shoulder.distanceTo(elbow),
        lower: elbow.distanceTo(hand),
      })
      link(chest, shoulder)
      link(hip, shoulder)
      link(shoulder, head, 0.36)
      link(shoulder, elbow)
      link(elbow, hand)
      const knee = make(s * 0.144, 0.391, 0.099, 0.12, 0.87)
      const foot = make(s * 0.176, 0.12, 0, 0.126, 0.79)
      this.legs.push({ s, knee, foot })
      link(hip, knee)
      link(knee, foot)
    }
    link(this.arms[0].shoulder, this.arms[1].shoulder)
    this.contacts = this.joints.filter((j) => !this.arms.some((a) => a.shoulder === j))
  }

  kick(x, y, z, tumble = 0) {
    this.limp = Math.max(this.limp, tumble)
    for (const j of this.joints) {
      // Off-centre impulses spin the body and leave the feet trailing.
      const k = 1 + clamp(j.y - this.hip.y, -0.6, 0.6) * 0.67
      j.v.x += x * k
      j.v.y += y + Math.sin(this.phase + j.x * 7) * 0.8
      j.v.z += z * k
    }
  }
  turn(angle, rate) {
    const d = angle - this.yaw
    this.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * rate
  }
  drive(dx, dz, power) {
    for (const j of this.joints) {
      const a = power * DT
      j.v.x += (dx - j.v.x) * a
      j.v.z += (dz - j.v.z) * a
    }
  }
  integrate() {
    this.previousYaw = this.solvedYaw
    this.solvedYaw = this.yaw
    this.limp = Math.max(0, this.limp - DT)
    this.time += DT
    const upright = clamp(1 - this.limp * 4, 0, 1)
    const h = this.hip
    const speed = Math.hypot(h.v.x, h.v.z)
    this.speed += (speed - this.speed) * 0.18
    this.walk += (clamp(this.speed * 0.55, 0, 1) - this.walk) * 0.15
    this.phase += DT * (2 + this.walk * (5 + this.speed * 1.6))
    const f = Math.sin(this.yaw),
      g = Math.cos(this.yaw)
    const a = this.time * 3.4 + this.id * 1.5
    const wobble = Math.sin(a) * 0.045 + Math.sin(this.phase) * (0.022 + this.walk * 0.088)
    const bounce = 0.018 * Math.sin(a * 1.5) + this.walk * 0.047 * Math.abs(Math.sin(this.phase))
    this.bend += ((this.phoneTarget ? 1 : 0) - this.bend) * 0.25
    const bend = this.bend
    const lean =
      (this.passing ? 0.045 : 0) +
      clamp(0.035 * (f * h.v.x + g * h.v.z), -0.12, 0.17) +
      0.029 * Math.sin(a * 0.84) +
      this.reach * 0.14 +
      bend * 0.15
    const tilt = wobble + this.sway
    this.sway *= 0.96
    const y = 0.645 + bounce - 0.28 * bend
    const height = clamp((y - h.y) * 155 - 18 * h.v.y, -40, 70)
    for (const j of this.joints) {
      j.prev.copy(j)
      j.v.y += DT * (upright * (gravity + height) - gravity)
      j.v.multiplyScalar(0.994)
    }
    // A spring and damper per joint acts as muscle torque. Use hip-relative
    // velocities so a launched passenger keeps their linear momentum.
    const pose = (j, side, up, front, k, damping) => {
      const x = side * g + front * f,
        z = front * g - side * f
      const gain = DT * upright
      j.v.x += ((h.x + x - j.x) * k + (h.v.x - j.v.x) * damping) * gain
      j.v.y += ((h.y + up - j.y) * k + (h.v.y - j.v.y) * damping) * gain
      j.v.z += ((h.z + z - j.z) * k + (h.v.z - j.v.z) * damping) * gain
    }
    pose(this.chest, tilt, 0.414 - 0.118 * bend, lean, 214, 13)
    pose(this.head, tilt * 1.7, 0.825 - 0.22 * bend, lean * 1.83 + 0.024, 132, 9)
    for (const { s, shoulder, elbow, hand } of this.arms) {
      const step = Math.sin(this.phase) * this.walk * s
      const out = this.reach
      const pump = this.passing ? 1 : 0
      const wave = Math.sin(a + s * 2)
      pose(shoulder, s * 0.263 + tilt, 0.428 - tilt * s * 0.5 - 0.118 * bend, lean, 210, 14)
      if (s === -1 && this.phoneTarget) {
        // Kneel, rotate the torso and pull the empty hand down to the screen.
        const target = this.phoneTarget
        pose(elbow, -0.31, 0.065, 0.42, 205, 12)
        hand.v.addScaledVector(
          vec.subVectors(target, hand).multiplyScalar(440).addScaledVector(hand.v, -22),
          DT * upright,
        )
        continue
      }
      pose(
        elbow,
        s * (0.38 + 0.055 * wave) + tilt,
        0.157 + pump * 0.052 + 0.24 * out + 0.045 * wave,
        lean + 0.055 - pump * 0.14 - (0.14 + pump * 0.134) * step + 0.265 * out,
        116,
        8,
      )
      pose(
        hand,
        s * (0.456 + 0.089 * wave - 0.19 * out + this.brace),
        -0.017 + pump * (0.277 - 0.121 * step) + 0.52 * out + 0.105 * wave,
        lean + 0.16 - (0.29 + 0.179 * pump) * step + 0.56 * out,
        105 + out * 235,
        8 + out * 7,
      )
    }
    for (const { s, knee, foot } of this.legs) {
      const step = Math.sin(this.phase) * this.walk * s
      const lift = Math.max(0, Math.cos(this.phase) * this.walk * s)
      pose(knee, s * 0.151, -0.27 + 0.115 * lift, 0.105 + 0.125 * step + lift * 0.08, 196, 12)
      pose(
        foot,
        s * 0.184 - 0.55 * tilt,
        -0.547 + 0.195 * lift,
        (this.passing ? 0.4 : 0.25) * step - 0.048 - lean * 0.7,
        178,
        11,
      )
    }
    for (const j of this.joints) j.addScaledVector(j.v, DT)
  }

  constrain() {
    for (const [a, b, length, k] of this.bones) stick(a, b, length, k)
    for (const { shoulder, hand } of this.arms) {
      if (shoulder.distanceToSquared(hand) < 0.066) stick(shoulder, hand, 0.26, 0.56)
    }
    for (const { foot } of this.legs) {
      if (this.hip.distanceToSquared(foot) < 0.07) stick(this.hip, foot, 0.27, 0.68)
    }
  }
  bounds(closing, gap) {
    for (const j of this.joints) {
      const r = j.radius
      j.y = Math.max(r, j.y)
      // Through traffic can run past both edges of the playable platform.
      if (this.passing) {
        j.z = clamp(j.z, 0.16 + r, 5.55 - r)
        continue
      }
      j.x = clamp(j.x, -4.18 + r, 4.18 - r)
      j.z = clamp(j.z, -2.36 + r, 5.25 - r)
      if (this.player && (j === this.hip || j === this.chest)) j.z = Math.max(j.z, 0.22)
      if (closing > 0) {
        // Sweep stray limbs away from the door plane before the two
        // panels meet. Point toward the side occupied by the pelvis.
        const side = this.boarded ? -1 : 1
        const margin = r + 0.24 - Math.max(0, 1.55 - closing * 4.6)
        j.z = side * Math.max(margin, side * j.z)
      }
      // Two wall segments, with rounded jambs. The vestibule opens up on
      // the far side of the door so bodies can slide along the bench.
      const x = Math.abs(j.x),
        z = Math.abs(j.z)
      const dx = Math.max(0, gap - x),
        dz = Math.max(0, z - 0.075)
      if (dx * dx + dz * dz >= r * r) continue
      if (dx > 0 && dz > 0) {
        const scale = r / Math.hypot(dx, dz) - 1
        j.x -= Math.sign(j.x) * dx * scale
        j.z += Math.sign(j.z) * dz * scale
      } else if (x - gap < z * -1 + 0.075 && x < gap + 0.075) {
        j.x = Math.sign(j.x) * (gap - r)
      } else j.z = (j.prev.z < 0 ? -1 : 1) * (0.075 + r)
    }
  }
  // Contacts and the grab constraint run after the bone solver. Let the
  // grasp slip slightly on a long reach instead of stretching the arms.
  limitReach() {
    for (const { shoulder, elbow, hand, upper, lower } of this.arms) {
      const a = shoulder.distanceTo(elbow),
        bMax = lower * 1.09
      if (a > upper * 1.09) elbow.lerp(shoulder, 1 - (upper * 1.09) / a)
      const b = elbow.distanceTo(hand)
      if (b > bMax) hand.lerp(elbow, 1 - bMax / b)
    }
  }
  finish() {
    for (const j of this.joints) {
      j.v
        .subVectors(j, j.prev)
        .multiplyScalar(1 / DT)
        .clampLength(0, 12)
      if (j.y < j.radius + 0.001 && this.limp > 0.14) {
        j.v.x *= 0.93
        j.v.z *= 0.93
      }
    }
  }
}

function contacts(a, b) {
  if (a.hip.distanceToSquared(b.hip) > 6.25) return
  for (const p of a.contacts)
    for (const q of b.contacts) {
      const r = p.radius + q.radius
      if (p.distanceToSquared(q) < r * r) stick(p, q, r, 0.82)
    }
}

export function simulate(dolls, grabbed = null, closing = 0, gap = DOOR) {
  const player = dolls[0]
  for (const d of dolls) d.integrate()
  for (let i = 0; i < 5; i++) {
    for (const d of dolls) d.constrain()
    if (grabbed) {
      for (const { hand } of player.arms) stick(hand, grabbed.chest, 0.285, 0.48)
      if (player.hip.distanceToSquared(grabbed.hip) > 1.21) stick(player.hip, grabbed.hip, 1.1, 0.23)
    }
    for (let j = 0; j < dolls.length; j++)
      for (let k = j + 1; k < dolls.length; k++) contacts(dolls[j], dolls[k])
    for (const d of dolls) d.bounds(closing, gap)
  }
  if (player.player) {
    player.limitReach()
    player.bounds(closing, gap)
  }
  for (const d of dolls) d.finish()
}
