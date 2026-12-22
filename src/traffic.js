import { DT, Puppet, clamp, simulate } from './physics.js'

export const MAX_RUNNERS = 6

// The lead runner telegraphs a hard hit. The others cross on neighbouring
// paths and jostle the player without taking away control.
export class Traffic {
  constructor(level) {
    this.level = level
    this.next = 1.6 - 0.1 * level
    this.waves = 0
    this.passes = 0
    this.runners = []
  }
  start(game) {
    const dir = (Math.ceil(this.waves / 2) + this.level) % 2 ? -1 : 1
    const lane = clamp(game.player.hip.z, 0.65, 4.35)
    const lanes = [0.85, 2.02, 3.18, 4.32].filter((z) => Math.abs(z - lane) > 0.9)
    this.waves++
    // Leave room to recover between crossings. Pairs become occasional
    // trios at Ikebukuro and regular trios for the final stop.
    this.next = 3.6 - this.level * 0.21 + 0.18 * Math.sin(this.waves * 3.7)
    const trio = this.level >= 4 || (this.level >= 2 && this.waves % 2 === 1)
    const size = trio ? 3 : 2
    const wait = 0.52 - 0.034 * this.level
    for (let i = 0; i < size && this.runners.length < MAX_RUNNERS; i++) {
      const side = i % 2 ? -dir : dir
      const route = i === 0 ? lane : lanes[(i + this.waves - 2) % lanes.length]
      const speed = (5.85 + 0.5 * this.level) * [1, 0.82, 0.93][i]
      const d = new Puppet(11 + this.passes++, -side * 7.75, route, (side * Math.PI) / 2)
      d.passing = true
      d.lead = i === 0 && this.waves % 2 === 1
      d.dir = side
      d.lane = route
      d.speedX = side * speed
      d.wait = wait + [0, 0.04, 0.51][i]
      d.touched = new Set()
      d.staggered = false
      d.phase = this.passes * 2
      for (const j of d.joints) j.v.x = d.speedX
      this.runners.push(d)
    }
    if (this.waves % 2 === 1) game.emit('warning', this.waves)
  }
  shove(game) {
    for (const d of this.runners) {
      if (d.wait > 0 || d.staggered || d.hip.distanceTo(game.player.hip) > 1.65) continue
      d.staggered = true
      const side = d.lane < 2.8 ? 1 : -1
      d.kick(-d.dir * 3.3, 2.2, side * 4.5, 0.57)
      d.sway = side * 0.37
      game.emit('sidestep', d)
    }
  }
  move(game) {
    const active = []
    for (const d of this.runners) {
      if (d.wait > 0) {
        d.wait -= DT
        if (d.wait > 0) continue
      }
      if (d.limp <= 0.17) {
        d.turn((d.dir * Math.PI) / 2, 0.27)
        const lane = d.lane + 0.074 * Math.sin(d.time * 7.6)
        d.drive(d.speedX, clamp((lane - d.hip.z) * 5, -3, 3), 17)
      }
      d.step = Math.floor(d.phase / Math.PI)
      active.push(d)
    }
    if (!active.length) return
    simulate(active)
    for (const d of active) {
      if (!game || d.staggered) continue
      if (d.lead && d.step !== Math.floor(d.phase / Math.PI) && !d.limp) game.emit('footfall')
      this.bump(game, d)
    }
    this.runners = this.runners.filter((d) => d.hip.x * d.dir <= 9.5 && d.time < 5)
  }
  bump(game, d) {
    for (const other of game.dolls) {
      if (other.boarded || d.touched.has(other)) continue
      const dx = other.hip.x - d.hip.x,
        dz = other.hip.z - d.hip.z
      if (Math.abs(dx) > 0.63 || Math.abs(dz) > 0.54 || other.hip.y > 1.5) continue
      if (other.player && game.cooldown > 0.38 && !game.stun) {
        this.shove(game)
        break
      }
      d.touched.add(other)
      if (
        !other.player &&
        (other.help > 0 ||
          other.limp > 0.38 ||
          other.spill > 0 ||
          (!d.lead && (game.grabbed === other || other.hip.z < 0.9)))
      )
        continue
      const vx = d.speedX
      d.sway = clamp(d.sway + (dz > 0 ? -0.22 : 0.22) * d.dir, -0.31, 0.31)
      d.kick(-vx * 0.27, 0.85, dz > 0 ? -1.26 : 1.26)
      if (other.player) {
        if (d.lead) game.knockDown(vx * 0.9, 1.22)
        else if (!game.stun) {
          other.kick(vx * 0.2, 0.85, dz > 0 ? 0.45 : -0.45)
          other.sway = 0.27 * d.dir
        }
      } else {
        if (d.lead) {
          if (game.grabbed === other) game.grabbed = null
          other.kick(vx * 0.96, 2.85, dz > 0 ? 2.45 : -1.45, 0.78)
        } else {
          // Glancing blows send people tumbling towards the carriage.
          const inward = vx * other.hip.x < 0
          other.kick(inward ? vx * 0.63 : -other.hip.x * 0.4, 2.5, -1.74, 0.46)
          other.sway = d.dir * 0.28
        }
        game.emit('bump', other)
      }
    }
  }
  exit() {
    this.runners = this.runners.filter((d) => d.wait <= 0)
    this.move()
  }
  tick(game) {
    this.next -= DT
    if (this.next <= 0 && game.time > 1.8 && this.runners.length < MAX_RUNNERS) this.start(game)
    this.move(game)
  }
}
