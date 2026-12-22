import { DT, clamp } from './physics.js'

// Riders who were already on the train stay on their feet. Model them as a
// tightly packed bed of spring-mounted bodies in the plane of the car floor.
// An arrival displaces its nearest neighbours, then the rows behind them.
export class Cabin {
  constructor() {
    this.riders = []
    for (let row = 0; row < 3; row++) {
      const count = row === 0 ? 6 : row === 1 ? 9 : 10
      const pitch = row === 0 ? 0.728 : 0.708
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * pitch
        const z = -0.54 - 0.738 * row + 0.042 * Math.sin(i * 3.1 + row)
        this.riders.push({ x, z, homeX: x, homeZ: z, row, slot: i, vx: 0, vz: 0, strain: 0, lean: 0 })
      }
    }
    this.pulse = 0
  }
  // Give a little under a shove. Only apply counterpressure at the sill,
  // so a rider who has made it aboard can settle without bouncing out.
  resist(d) {
    if (d.boarded || d.spill > 0 || d.hip.z > 0.63 || d.hip.z < -0.46) return
    let pressure = 0
    for (const r of this.riders) {
      if (r.row !== 0) break
      const dist = Math.hypot(d.chest.x - r.x, d.chest.z - r.z)
      pressure += Math.max(0, 0.8 - dist)
    }
    if (!pressure) return
    const force = Math.min(pressure * 14, 7) * DT
    d.hip.v.z += force
    d.chest.v.z += force * 1.5
    d.head.v.z += force
  }
  update(crowd) {
    this.pulse = Math.max(0, this.pulse - DT * 1.65)
    const near = crowd.filter((d) => d.hip.z < 0.74 || d.head.z < 0.35)
    const bodies = this.riders
    for (const r of bodies) {
      r.prevX = r.x
      r.prevZ = r.z
      r.vx += ((r.homeX - r.x) * 43 - 10 * r.vx) * DT
      r.vz += ((r.homeZ - r.z) * 35 - 8 * r.vz) * DT
      r.x += r.vx * DT
      r.z += r.vz * DT
    }
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < bodies.length; i++) {
        const r = bodies[i]
        for (let j = i + 1; j < bodies.length; j++) {
          const s = bodies[j],
            dx = s.x - r.x,
            dz = s.z - r.z
          const sq = dx * dx + dz * dz
          if (sq >= 0.7 * 0.7 || sq < 1e-8) continue
          const push = (0.7 / Math.sqrt(sq) - 1) * 0.41
          r.x -= push * dx
          r.z -= push * dz
          s.x += push * dx
          s.z += push * dz
        }
        // Heads and shoulders take up space even when a rider is lying
        // sideways. The front row can fold back into the other rows.
        for (const d of near) {
          for (const joint of [d.hip, d.head]) {
            let dx = r.x - joint.x,
              dz = r.z - joint.z
            const radius = joint === d.head && joint.y > 0.88 ? 0.794 : 0.607
            if (dx * dx + dz * dz >= radius * radius) continue
            if (joint.z > -0.56 && dz > -0.14) dz = -0.14
            const scale = Math.max(0, radius / Math.max(0.024, Math.hypot(dx, dz)) - 1) * 0.77
            r.x += dx * scale
            r.z += dz * scale
          }
        }
        r.x = clamp(r.x, r.homeX - 0.74, r.homeX + 0.74)
        r.z = clamp(r.z, -2.59, -0.445)
      }
    }
    for (const r of bodies) {
      r.vx = clamp((r.x - r.prevX) / DT, -3, 3)
      r.vz = clamp((r.z - r.prevZ) / DT, -3, 3)
      const squeeze = Math.hypot(r.x - r.homeX, r.z - r.homeZ) * 1.95
      r.strain += (clamp(squeeze + Math.abs(r.vz) * 0.12 + this.pulse, 0, 1) - r.strain) * 0.27
      r.lean += (clamp((r.homeX - r.x) * 0.46 + r.vx * 0.085, -0.33, 0.33) - r.lean) * 0.26
    }
  }
}
