import { Puppet, clamp, simulate, DT, DOOR } from './physics.js'

import { Cabin } from './cabin.js'
import { Traffic } from './traffic.js'
import { Phone } from './phone.js'

export const levels = [
  { station: 'Shibuya', kanji: '渋谷', count: 5, seconds: 22, surge: 6.1 },
  { station: 'Shinjuku', kanji: '新宿', count: 6, seconds: 21, surge: 5.7 },
  { station: 'Ikebukuro', kanji: '池袋', count: 7, seconds: 20, surge: 5.3 },
  { station: 'Ueno', kanji: '上野', count: 8, seconds: 19, surge: 5 },
  { station: 'Tokyo', kanji: '東京', count: 9, seconds: 18, surge: 4.7 },
]
const lineUp = [
  [-2.48, 2.24, 0.65],
  [-1.59, 1.01, 0.14],
  [0.32, 2.17, -0.28],
  [1.37, 1.04, -0.2],
  [2.44, 2.36, -0.66],
  [-1.23, 2.65, 0.3],
  [1.18, 2.77, -0.7],
  [3.34, 1.3, -1],
  [-3.29, 1.29, 0.9],
]
export const idle = { x: 0, z: 0, push: false, grab: false, run: false, close: false }
const length = Math.hypot
export class Game {
  constructor(emit = () => {}, stop = 0) {
    this.emit = emit
    this.load(stop)
  }
  load(index) {
    this.index = index
    this.level = levels[index]
    this.time = this.level.seconds
    this.nextWave = this.level.surge
    this.waves = 0
    this.rushAt = 2
    this.traffic = new Traffic(this.index)
    this.phone = null
    this.nextPhone = 0.07
    this.drops = 0
    this.cabin = new Cabin()
    this.finalCall = false
    this.jammed = false
    this.blocker = null
    this.shoveHeld = false
    this.repeating = false
    this.shoveRecovery = 0
    this.latched = false
    this.departure = 0
    this.recovery = 0
    this.stun = 0
    this.elapsed = 0
    this.mode = 'ready'
    this.paused = false
    this.door = 0
    this.player = new Puppet(-1, -0.58, 4.22, Math.PI - 0.17)
    this.crowd = lineUp.slice(0, this.level.count).map((args, i) => new Puppet(i, ...args))
    this.dolls = [this.player, ...this.crowd]
    this.grabbed = null
    this.grabLock = false
    this.cooldown = 0
    this.hits = 0
    this.spills = 0
    this.aboard = 0
    this.emit('load', this)
  }
  pause() {
    if (this.mode !== 'ready' && this.mode !== 'playing') return
    this.paused = !this.paused
    this.emit('pause', this.paused)
  }
  advance() {
    if (this.mode === 'won') this.load((this.index + 1) % levels.length)
    else if (this.mode === 'lost') this.load(this.index)
    else if (this.paused) this.pause()
  }
  updatePlayer(input) {
    const p = this.player
    this.stun = Math.max(0, this.stun - DT)
    this.recovery = Math.max(0, this.recovery - DT)
    if (this.stun > 0) {
      this.grabbed = null
      p.reach = 0
      return
    }
    const magnitude = length(input.x, input.z)
    const vx = input.x / Math.max(1, magnitude),
      vz = input.z / Math.max(1, magnitude)
    if (magnitude > 0.08) p.turn(Math.atan2(vx, vz), 0.235)
    if (!input.grab) {
      this.grabbed = null
      this.grabLock = false
    }
    if (this.grabbed?.boarded) this.grabbed = null
    if (input.grab && !this.grabbed && !this.grabLock) {
      let best = magnitude > 0.08 || !this.repeating ? 1.48 : 1.05
      for (const d of this.crowd) {
        const dist = p.chest.distanceTo(d.chest)
        if (!d.boarded && dist < best) {
          this.grabbed = d
          best = dist
        }
      }
      if (this.grabbed) this.emit('grab', this.grabbed)
    }
    this.cooldown = Math.max(0, this.cooldown - DT)
    if (input.push && this.cooldown <= 0) this.push(vx, vz)
    this.repeating = input.push
    const reaching = this.cooldown > 0.315 || this.grabbed || (input.grab && !this.grabLock)
    p.reach += ((reaching ? 1 : 0) - p.reach) * 0.38
    const speed = this.grabbed ? 3.15 : input.run ? 5.95 : 3.85
    p.drive(vx * speed, vz * speed, p.limp > 0 ? 2 : 11)
    if (this.grabbed) {
      const h = this.grabbed.hip
      const x = p.hip.x + 0.78 * Math.sin(p.yaw),
        z = p.hip.z + 0.78 * Math.cos(p.yaw)
      this.grabbed.drive(vx * speed + (x - h.x) * 5, vz * speed + (z - h.z) * 5, 10)
      this.grabbed.limp = 0.22
    }
  }
  push(vx, vz) {
    this.cooldown = 0.52
    const p = this.player,
      h = p.hip
    const speed = length(vx, vz)
    const moving = speed > 0.08
    const aimX = moving ? vx / speed : Math.sin(p.yaw)
    const aimZ = moving ? vz / speed : Math.cos(p.yaw)
    // A held Shove still hits at arm’s length while standing still.
    const range = moving || !this.repeating ? 1.295 : 0.92
    let hits = 0
    for (const d of this.crowd) {
      if (d.boarded) continue
      const dx = d.hip.x - h.x,
        dz = d.hip.z - h.z
      const dist = length(dx, dz)
      const held = d === this.grabbed
      if (!held && Math.min(dist, d.chest.distanceTo(p.chest)) > range) continue
      if (!held && dx * aimX + dz * aimZ < -0.48 && dist > 0.8) continue
      // Catch a near miss, but never reverse the player's intended throw.
      // Slide along the train when aiming into the wall beside the doors.
      const tx = -d.hip.x,
        tz = -0.95 - d.hip.z
      const l = length(tx, tz) || 1
      const alignment = (aimX * tx + aimZ * tz) / l
      const assist = clamp((alignment + 0.15) * 1.3, 0, moving ? 0.73 : 0.35)
      let x = aimX * (1 - assist) + assist * (tx / l)
      let z = aimZ * (1 - assist) + assist * (tz / l)
      if (aimZ < -0.3 && Math.abs(tx) > this.gap - 0.27 && d.hip.z < 1.38 && alignment > 0) {
        x = Math.sign(tx)
        z = -0.21
      }
      const force = (held ? 12.4 : 8.6 - 0.28 * this.index) / Math.max(0.32, length(x, z))
      for (const j of d.joints) j.v.multiplyScalar(0.32)
      d.kick(force * x, held ? 3.85 : 2.4, force * z, 0.51 + 0.06 * (d.id % 3))
      d.spill = 0
      d.help = alignment > 0 ? (held ? 0.7 : 0.24 - 0.031 * this.index) : 0
      hits++
      this.emit('hit', d)
    }
    this.traffic.shove(this)
    if (hits) {
      this.hits += hits
      p.sway = (this.hits % 2 ? 1 : -1) * 0.14
      p.kick(-aimX * 1.25, 1.15, -aimZ * 1.25)
      this.grabLock = true
      this.grabbed = null
    } else if (moving) {
      p.kick(vx * 1.85, 0.64, vz * 1.85)
    }
    this.emit('push', hits)
  }
  updatePhone() {
    if (this.phone && !this.phone.tick(this)) this.phone = null
    this.nextPhone -= DT
    if (this.phone || this.nextPhone > 0 || this.time < 2.4) return
    const side = this.drops % 2 === 0 ? 1 : -1
    const candidates = this.crowd.filter(
      (d) => !d.boarded && d !== this.grabbed && d.hip.z > 0.58 && !d.limp && !(d.spill > 0),
    )
    const score = (d) => length(d.hip.x - side * 2.1, d.hip.z - 2.4)
    candidates.sort((a, b) => score(a) - score(b))
    if (!candidates.length) return
    this.phone = new Phone(candidates[0])
    this.drops++
    this.nextPhone = 5.5 - this.index * 0.48
    this.emit('ring')
  }
  clearPhone() {
    if (this.phone) this.phone.owner.phoneTarget = null
    this.phone = null
  }
  updateCrowd(d) {
    if (d === this.grabbed) return
    const h = d.hip,
      t = this.elapsed + d.id * 2.17
    d.reach = 0.16 + 0.16 * Math.sin(t * 4.4)
    if (this.phone?.owner === d && this.phone.chase(this)) return
    if (d.spill > 0) {
      d.spill -= DT
      if (d.chest.distanceTo(this.player.chest) < 0.98) {
        this.knockDown(h.x > this.player.hip.x ? -2 : 2, 4.7)
      }
      // Split a two-person surge into two lanes and fan out on the platform.
      const fan = h.z > 0.2 ? d.lane * 3.8 : (d.lane * 0.38 - h.x) * 5
      d.drive(clamp(fan, -4, 4), 6.2, 8)
    } else if (d.boarded) {
      const x = (d.id % 2 ? 1 : -1) * (0.35 + Math.floor(d.id / 2) * 0.73)
      d.drive(clamp((x - h.x) * 3, -3, 3), clamp((-0.81 - h.z) * 4, -3.6, 2), 5)
      d.turn(Math.sin(t) * 0.5, 0.04)
    } else if (d.help > 0 || h.z < 0.18) {
      d.help = Math.max(0, (d.help || 0) - DT)
      const inDoor = Math.abs(h.x) < this.gap - 0.18
      d.drive(clamp(-h.x * 2.15, -4, 4), inDoor ? -3.8 : -0.32, d.limp > 0 ? 2.45 : 5)
    } else {
      const wander = 0.82 + 0.13 * this.index
      // The unsteady queue periodically scrambles sideways. Each runner
      // has a different phase, so the scrum keeps changing shape.
      const sprint = d.limp <= 0 && Math.sin(t * 1.81) > 0.83
      const dir = h.x > 0 ? -1 : 1
      d.drive(
        (sprint ? dir * (2.35 + this.index * 0.23) : Math.sin(t * 1.6) * wander) -
          clamp(h.x - lineUp[d.id][0] * 0.78, -1, 1) * 0.12,
        Math.cos(t * 2.1) * wander + (2.05 - h.z) * 0.32 + (sprint ? 1.5 : 0),
        d.limp > 0 ? 2.45 : 4.7,
      )
      const facing = Math.atan2(this.player.hip.x - h.x, this.player.hip.z - h.z)
      d.turn(facing + 0.34 * Math.sin(t * 2), 0.038)
      if (this.player.speed > 4.5 && d.limp <= 0 && d.hip.distanceTo(this.player.hip) < 0.84) {
        d.kick(Math.sin(this.player.yaw) * 3, 1.4, Math.cos(this.player.yaw) * 3, 0.36)
        this.player.sway = 0.16
        this.emit('bump', d)
      }
    }
  }
  knockDown(x, z) {
    // Don't chain stuns when a passing commuter and a surge arrive together.
    if (this.recovery > 0) return
    this.stun = 0.41
    this.recovery = 1.42
    this.grabbed = null
    this.player.kick(x, 2.85, z, 0.56)
    this.emit('bump', this.player)
  }
  get packed() {
    return this.aboard === this.level.count && !this.crowd.some((d) => d.spill > 0)
  }
  get atDoor() {
    const h = this.player.hip
    return Math.abs(h.x) <= DOOR && h.z <= 1.8
  }
  get cover() {
    return this.door * this.door * (3 - 2 * this.door)
  }
  get gap() {
    return DOOR * (1 - this.cover)
  }
  // A jam wedges the panels in place. Letting go to tap Shove on a
  // touchscreen is safe. Otherwise the springs push the doors back open.
  closeDoors(input) {
    if (!this.door) {
      this.grabbed = null
      if (this.index > 0) {
        const distance = (d) => length(d.hip.x, d.hip.z)
        this.blocker = this.crowd.reduce((a, b) => (distance(a) < distance(b) ? a : b))
      }
      this.emit('close')
    }
    if (this.jammed) {
      if (input.push && !this.shoveHeld) {
        const d = this.blocker
        this.jammed = false
        this.blocker = null
        this.shoveRecovery = 0.3
        d.kick(-d.hip.x, 1.65, -5.7, 0.42)
        this.cabin.pulse = 1
        this.player.kick(0, 0.8, 0.85)
        this.emit('hit', d)
        this.emit('push', 1)
      }
    } else {
      this.shoveRecovery = Math.max(0, this.shoveRecovery - DT)
      if (input.close) this.door = Math.min(1, this.door + DT / 0.9)
      else if (!this.shoveRecovery) this.door = Math.max(0, this.door - DT * 2.35)
      if (this.blocker && this.door >= 0.5) {
        this.door = 0.5
        this.jammed = true
        this.cabin.pulse = 1
        this.emit('jam', this.blocker)
      }
    }
    this.shoveHeld = input.push
    this.settle(true)
    if (!this.door) this.blocker = null
    if (this.door === 1) {
      this.latched = true
      this.emit('lock')
      this.depart()
    }
  }
  settle(bracing) {
    const p = this.player
    for (const d of this.dolls) {
      const h = d.hip
      if (bracing && d === p) {
        p.turn(Math.PI, 0.32)
        p.drive(clamp(-h.x * 8, -5, 5), (0.85 - h.z) * 7, 18)
        p.reach = 1
        p.brace = this.door ? clamp(this.gap - 0.12, 0, 0.55) : 0
        p.sway = Math.sin(this.elapsed * (this.jammed ? 39 : 16)) * 0.055
      } else if (d === this.blocker) {
        d.turn(0, 0.2)
        d.drive(clamp(-h.x * 7, -5, 5), (-0.32 - h.z) * 6, 14)
        d.reach = 0.7
      } else {
        d.reach *= 0.86
        const target = d.boarded ? -1.38 : Math.max(h.z, 1.08)
        d.drive(0, clamp((target - h.z) * 5, -4, 4), 9)
      }
    }
    simulate(this.dolls, null, this.door, this.gap)
    this.cabin.update(this.crowd)
    this.traffic.exit()
  }
  depart() {
    this.mode = 'departing'
    this.emit('depart')
  }
  wave() {
    this.nextWave = this.level.surge
    this.waves++
    const inside = this.crowd.filter((d) => d.boarded).sort((a, b) => Math.abs(a.hip.x) - Math.abs(b.hip.x))
    const count = Math.min(inside.length, this.index >= 2 && this.waves % 2 === 1 ? 2 : 1)
    for (let i = 0; i < count; i++) {
      const d = inside[i]
      d.spill = 0.79
      d.lane = (this.waves % 2 ? 1 : -1) * (i === 0 ? 1 : -1)
      d.help = 0
      d.kick(-d.hip.x * 2.75, 2.25, 4.2, 0.85)
    }
    if (count) {
      this.cabin.pulse = 1
      this.emit('surge', count)
    }
  }
  tick(input = idle) {
    if (this.paused || this.mode === 'won' || this.mode === 'lost') return
    if (this.mode === 'missed') {
      // The driver secures the car only after the deadline has been
      // missed. This can never turn a full but unlocked car into a win.
      this.door = Math.min(1, this.door + DT * 1.85)
      this.settle(false)
      if (this.door === 1) this.depart()
      return
    }
    if (this.mode === 'departing') {
      this.departure = Math.min(1, this.departure + DT / 1.35)
      this.settle(false)
      if (this.departure === 1) {
        this.mode = this.latched ? 'won' : 'lost'
        this.emit(this.mode, this)
      }
      return
    }
    if (this.mode === 'ready') {
      if (!(input.x || input.z || input.push || input.grab)) {
        // Keep the line in place until the first input, but let the upper bodies sway.
        for (const [i, d] of this.dolls.entries()) {
          const [x, z] = i === 0 ? [-0.58, 4.22] : lineUp[i - 1]
          if (d.player) d.reach = 0.12 + 0.1 * Math.cos(d.time * 3)
          else {
            d.reach = 0.2 + 0.19 * Math.sin(d.time * 3.5 + d.id * 1.6)
            d.sway = 0.058 * Math.cos(d.time * 2.35 + d.id * 1.2)
          }
          d.drive((x - d.hip.x) * 6, (z - d.hip.z) * 6, 10)
        }
        simulate(this.dolls)
        return
      }
      this.mode = 'playing'
      this.emit('start')
    }
    this.elapsed += DT
    this.time = Math.max(0, this.time - DT)
    if (this.time < 0.00001) this.time = 0
    if (!this.time) {
      this.mode = 'missed'
      this.clearPhone()
      this.grabbed = this.blocker = null
      this.jammed = false
      this.player.brace = 0
      this.emit('missed')
      return
    }
    if (this.time <= 4 && !this.finalCall) {
      this.finalCall = true
      this.emit('lastCall')
    }
    const wasPacked = this.packed
    if (this.door || (wasPacked && this.atDoor && !this.stun && input.close)) {
      this.closeDoors(input)
      return
    }
    this.nextWave -= DT
    if (this.nextWave <= 0 && this.time > 2.15) this.wave()
    this.updatePlayer(input)
    if (!wasPacked) this.updatePhone()
    for (const d of this.crowd) this.updateCrowd(d)
    if (wasPacked) this.traffic.exit()
    else this.traffic.tick(this)
    for (const d of this.crowd) this.cabin.resist(d)
    simulate(this.dolls, this.grabbed, 0, this.gap)
    this.cabin.update(this.crowd)
    for (const d of this.crowd) {
      if (!d.boarded && d.hip.z < -0.46 && !(d.spill > 0)) {
        d.boarded = true
        if (this.phone?.owner === d) this.clearPhone()
        d.help = 0
        this.emit('board', d)
      } else if (d.boarded && d.hip.z > 0.08) {
        d.boarded = false
        this.spills++
        this.emit('spill', d)
      }
    }
    this.aboard = this.crowd.filter((d) => d.boarded).length
    // A tightly packed group triggers pressure even between timed waves.
    // Only cross each threshold once, so recovering a spill is always possible.
    if (
      this.aboard >= this.rushAt &&
      this.aboard < this.level.count &&
      this.nextWave > 1.5 &&
      this.time > 3.0
    ) {
      this.nextWave = Math.min(this.nextWave, 0.66)
      this.rushAt = this.index >= 2 ? this.rushAt + 4 : Infinity
    }
    // Give a long throw time to pay off. An unattended car can still
    // spill passengers out again, and the station clock never stops.
    if (!wasPacked && this.packed) {
      this.nextWave = Math.max(this.nextWave, 3.2)
      this.emit('packed')
    }
  }
}
