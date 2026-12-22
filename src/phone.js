import { Vector3 } from 'three'
import { DT, clamp } from './physics.js'

// One distraction at a time, so the player can follow the owner through
// the crowd. Only waiting passengers chase phones. No extra scoring target.
export class Phone {
  constructor(owner) {
    this.owner = owner
    this.hand = owner.arms[0].hand
    this.position = new Vector3().copy(this.hand)
    this.previous = this.position.clone()
    this.velocity = new Vector3()
    this.state = 'ringing'
    this.age = 0
    this.spin = 0
    this.flip = 0
    this.kicks = 0
    this.pickup = 0
    this.cooldown = 0
  }
  drop(game) {
    this.age = 0
    this.state = 'loose'
    const p = this.position
    const side = p.x > 0 ? -1 : 1
    this.velocity.set(side * 2.35, 2.15, clamp((3.9 - p.z) * 1.55, -2.5, 3.2))
    this.owner.sway = side * 0.27
    this.owner.kick(0, 1.54, 0)
    game.emit('drop', this.owner)
  }
  move(game) {
    const p = this.position,
      v = this.velocity
    this.cooldown -= DT
    v.y -= 15 * DT
    p.addScaledVector(v, DT)
    // Bounce off the sill, platform limits and the studded yellow strip.
    if (Math.abs(p.x) > 3.74) {
      p.x = clamp(p.x, -3.74, 3.74)
      v.x *= -0.6
    }
    if (p.z < 0.6 || p.z > 4.77) {
      p.z = clamp(p.z, 0.6, 4.77)
      v.z *= -0.6
    }
    const floor = p.z > 1.3 && p.z < 2.02 ? 0.145 : 0.094
    if (p.y > floor) {
      this.spin += DT * 6
      this.flip += DT * 9
      return
    }
    p.y = floor
    this.flip = 0
    if (v.y < -2.2) game.emit('clatter')
    v.y = v.y < -1.2 ? -v.y * 0.38 : 0
    v.x *= 0.86
    v.z *= 0.86
    if (this.cooldown > 0 || this.kicks >= 2) return

    // Moving shoes can punt the phone out of the owner's reach.
    for (const d of [...game.dolls, ...game.traffic.runners]) {
      if (d === this.owner || d.boarded || d.speed < 1.65 || d.wait > 0) continue
      if (!d.legs.some(({ foot }) => foot.distanceToSquared(p) < 0.34 ** 2)) continue
      const speed = Math.hypot(d.hip.v.x, d.hip.v.z)
      if (speed < 1) continue
      v.set((3.6 * d.hip.v.x) / speed, 2.1, (3.6 * d.hip.v.z) / speed)
      this.kicks++
      this.pickup = 0
      this.cooldown = 0.6
      game.emit('clatter')
      break
    }
  }
  tick(game) {
    this.previous.copy(this.position)
    this.age += DT
    const d = this.owner
    d.phoneTarget = null
    if (d.boarded || this.age > 4.1) return false
    if (this.state === 'loose') this.move(game)
    else {
      this.position.copy(this.hand)
      if (this.state === 'found') return this.age < 0.63
      if (this.age >= 0.66 || d.limp > 0 || d === game.grabbed) this.drop(game)
    }
    return true
  }
  chase(game) {
    const d = this.owner
    if (d.limp > 0 || d.help > 0 || d.spill > 0 || d.hip.z < 0.2 || d === game.grabbed) return false
    if (this.state !== 'loose') {
      d.reach = 0.66
      return false
    }
    const p = this.position
    const dx = p.x - d.hip.x,
      dz = p.z - d.hip.z
    const dist = Math.hypot(dx, dz)
    const close = dist < 0.94 && p.y < 0.38
    if (dist > 0.18) d.turn(Math.atan2(dx, dz), 0.28)
    d.reach = 0.92
    const speed = clamp((dist - 0.55) * 5.8, -1.6, 4.2)
    const scale = speed / Math.max(0.2, dist)
    d.drive(dx * scale, dz * scale, 12)
    if (close) {
      d.phoneTarget = p
      this.pickup += DT
      if (this.pickup > 0.26 && this.hand.distanceTo(p) < 0.39) {
        this.state = 'found'
        this.age = 0
        d.phoneTarget = null
        this.position.copy(this.hand)
        d.kick(0, 1.75, 0)
        game.emit('pickup', d)
      }
    } else this.pickup = 0
    return true
  }
}
