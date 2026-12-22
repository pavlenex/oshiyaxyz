import * as T from 'three'
import { Batch, V, paint, turn, decal } from './art.js'
import { drawPerson, drawCabin } from './people.js'
import { buildStation } from './station.js'
import { makeLane, makeDoorMark } from './lane.js'
import { clamp } from './physics.js'
import { samplePose } from './pose.js'
import { MAX_RUNNERS } from './traffic.js'

const point = new V()
function drawPhone(b, phone, time, alpha) {
  const loose = phone.state === 'loose'
  const p = loose
    ? point.lerpVectors(phone.previous, phone.position, alpha)
    : point.lerpVectors(phone.hand.prev, phone.hand, alpha)
  const spin = loose ? phone.spin : 0.18 * Math.sin(time * 38)
  const flip = loose ? phone.flip : -1.04
  if (!loose) {
    p.y += 0.112
    p.z += 0.076
  }
  b.at(p, turn(flip, spin, 0), () => {
    b.round(0x111832, 0, 0, 0, 0.28, 0.062, 0.465)
    b.glow(0xff3992, 0, -0.009, 0, 0.283, 0.016, 0.468)
    b.glow(0x04daff, 0, 0.035, 0, 0.226, 0.012, 0.39)
    b.glow(0x12243a, 0, 0.045, -0.181, 0.089, 0.008, 0.028)
    b.glow(0xffffff, 0, 0.045, -0.02, 0.157, 0.009, 0.102)
    b.glow(0xffffff, -0.038, 0.045, 0.034, 0.04, 0.009, 0.049)
    for (const x of [-0.042, 0, 0.042]) b.glow(0x153354, x, 0.054, -0.017, 0.019, 0.01, 0.022)
    b.glow(0xffffff, 0, 0.045, 0.17, 0.08, 0.008, 0.011)
  })
  if (!loose) return
  // A flashing ring marks the phone even as feet pass in front of it.
  const size = 0.73 + 0.085 * Math.sin(time * 13)
  b.shape('rim', 0x16223a, p.x, 0.083, p.z, size, size, 0.11, turn(Math.PI / 2))
  b.shape('rim', 0x48efff, p.x, 0.091, p.z, size * 0.93, size * 0.93, 0.1, turn(Math.PI / 2), true)
  for (const s of [-1, 1]) {
    for (const a of [0, 1]) {
      b.glow(
        0xffdd29,
        p.x + s * (0.19 + 0.08 * a),
        p.y + 0.21 - a * 0.083,
        p.z,
        0.04,
        0.126,
        0.04,
        turn(0, 0, -s * (0.52 + 0.6 * a)),
      )
    }
  }
}

export class World {
  constructor(canvas) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    const renderer = this.renderer
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFSoftShadowMap
    const scene = (this.scene = new T.Scene())
    scene.background = new T.Color(0x9ecae5)
    this.camera = new T.PerspectiveCamera(48, 1, 0.05, 60)
    scene.add(new T.HemisphereLight(0xfffbf4, 0xd3d9ff, 1.56))
    const sun = (this.sun = new T.DirectionalLight(0xfff0da, 2.28))
    sun.position.set(-5.3, 8.5, 4.2)
    sun.castShadow = true
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.1, far: 23 })
    const small = Math.min(innerWidth, innerHeight) < 600
    const shadowSize = small ? 768 : 1536
    sun.shadow.mapSize.set(shadowSize, shadowSize)
    this.pixelBudget = small ? 1160000 : 2100000
    sun.shadow.normalBias = 0.018
    sun.shadow.bias = -0.0002
    scene.add(sun)
    const rim = new T.DirectionalLight(0xfff0da, 2.4)
    rim.position.set(1, 3, -4)
    scene.add(rim)
    this.station = buildStation(scene)
    this.batch = new Batch(scene)
    this.lane = makeLane(scene)
    this.mark = makeDoorMark(scene)
    this.cabin = new Batch(this.station.train, false, true)
    this.shadows = []
    const shadow = paint(96, 96, (g) => {
      const r = g.createRadialGradient(48, 48, 0, 48, 48, 48)
      r.addColorStop(0, '#1b10219e')
      r.addColorStop(0.46, '#201e345c')
      r.addColorStop(1, '#15183400')
      g.fillStyle = r
      g.fillRect(0, 0, 96, 96)
    })
    for (let i = 0; i < 10 + MAX_RUNNERS; i++) {
      const group = []
      for (let j = 0; j < 3; j++)
        group.push(decal(scene, shadow, 0, 0, 0, 1, 1, turn(-Math.PI * 0.5), true, true))
      this.shadows.push(group)
    }
    this.shake = 0
    this.resolution = 1
    this.samples = 0
    this.renderTime = 0
    this.resize()
  }
  resize() {
    const w = innerWidth,
      h = innerHeight
    this.renderer.setPixelRatio(
      Math.min(2, window.devicePixelRatio, Math.sqrt(this.pixelBudget / (w * h))) * this.resolution,
    )
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.fov = w / h >= 1.13 ? 48 : Math.min(78, 48 + 31 * (1.13 - w / h))
    this.camera.updateProjectionMatrix()
  }
  setLevel(game) {
    this.sun.color.set([0xfff0da, 0xffddb5, 0xf5f2ff, 0xd1e8ff, 0xffd0b1][game.index])
    this.sun.position.x = [-5.3, -4.1, -1.7, 3.8, 5.9][game.index]
    this.station.label(game.level)
    this.station.train.position.x = 0
    this.station.slide(0)
    this.previousDoor = 0
    this.camX = -0.58
    this.camZ = 4.22
    this.shake = 0
  }
  screen(world) {
    point.copy(world).project(this.camera)
    return [(point.x + 1) * innerWidth * 0.5, (1 - point.y) * innerHeight * 0.5]
  }
  render(game, time, delta, alpha = 1) {
    // Bound fill rate on high-DPI screens with slower GPUs.
    if (delta > 0 && !game.paused) {
      this.samples++
      this.renderTime += delta
      if (this.samples === 60) {
        if (this.renderTime > 2 && this.resolution > 0.66) {
          this.resolution *= 0.8
          this.resize()
        } else if (this.renderTime < 1.22 && this.resolution < 1) {
          this.resolution = Math.min(1, this.resolution * 1.25)
          this.resize()
        }
        this.samples = this.renderTime = 0
      }
    }
    const player = samplePose(game.player, alpha),
      cam = this.camera
    const decay = 1 - Math.exp(-delta * 6)
    this.camX += (player.hip.x * (1 - game.departure) - this.camX) * decay
    this.camZ += (player.hip.z - this.camZ) * decay
    const t = clamp(1 - this.camZ / 4.22, 0, 1)
    const back = Math.max(0, 1.07 - cam.aspect)
    this.shake *= Math.exp(-delta * 13)
    cam.position.set(
      this.camX * 0.86 + 0.94 * (1 - t) + this.shake * Math.sin(time * 93),
      3.68 + t * 2.13 + back * 1.36 + Math.sin(time * 111) * this.shake,
      9.18 - t * 2.21 + back * 2.35 + Math.max(0, this.camZ - 4.22) * 0.88,
    )
    cam.lookAt(this.camX * 0.5 + 0.34 * (1 - t), 1.37 - t * 0.52 + back * 0.05, 1.9 - t * 0.99)
    const b = this.batch
    const train = this.station.train
    train.position.x = -7.6 * game.departure ** 2
    this.mark.visible = game.mode === 'playing' && game.packed
    this.mark.material.opacity = game.atDoor ? 0.95 : 0.76 + 0.24 * Math.sin(time * 10)
    drawCabin(this.cabin, game.cabin, time, game.index)
    const traffic = game.traffic
    const runners = traffic.runners.filter((d) => d.wait <= 0)
    b.begin()
    for (let i = 0; i < this.shadows.length; i++) {
      const body = i >= 10 ? runners[i - 10] : game.dolls[i]
      for (const shade of this.shadows[i]) shade.visible = !!body
      if (!body) continue
      const d = body.player ? player : samplePose(body, alpha)
      if (d.boarded && game.departure) {
        b.at(train.position, train.quaternion, () => drawPerson(b, d, time, game.index * 2))
      } else drawPerson(b, d, time, game.index * 2)
      const spots = [d.hip, ...d.legs.map((l) => l.foot)]
      for (let j = 0; j < 3; j++) {
        const s = this.shadows[i][j],
          a = spots[j]
        const base = j === 0 ? 1.58 : 0.58
        s.scale.set(base, base * 0.69, 1)
        s.material.opacity = j === 0 ? 0.73 : clamp(1.39 - a.y * 3, 0, 1)
        s.position.set(
          a.x + (d.boarded ? train.position.x : 0),
          a.z > 1.3 && a.z < 2 ? 0.069 : a.z < 0.104 ? 0.04 : 0.011,
          a.z,
        )
      }
    }
    const lead = traffic.runners.find((d) => d.lead && !d.staggered && d.hip.x * d.dir < 5)
    const crossing = !game.packed && game.mode === 'playing'
    this.lane.visible = !!lead && crossing
    if (this.lane.visible) {
      this.lane.position.z = lead.lane
      const tex = this.lane.material.map
      tex.repeat.x = lead.dir * 5
      tex.offset.x = -game.elapsed * 1.9
      this.lane.material.opacity = lead.wait > 0 ? 0.8 + 0.19 * Math.sin(18 * game.elapsed) : 0.28
    }
    if (crossing) {
      for (const runner of runners) {
        if (runner.staggered) continue
        const { x, y, z } = point.lerpVectors(runner.head.prev, runner.head, alpha)
        for (const offset of [-0.095, 0.095])
          for (const s of [-1, 1]) {
            const tilt = turn(0, 0, -s * runner.dir * 0.74)
            b.glow(0x152039, x + offset, y + 0.685 + s * 0.061, z, 0.247, 0.12, 0.064, tilt)
            b.glow(0xffe431, x + offset, y + 0.685 + s * 0.061, z + 0.04, 0.188, 0.064, 0.03, tilt)
          }
      }
    }
    if (game.phone) drawPhone(b, game.phone, time, alpha)
    if (game.cover > 0 && game.cover < 1) {
      for (const s of [-1, 1]) {
        const color = game.jammed || game.mode === 'missed' ? 0xff3621 : 0xffcb29
        b.glow(color, s * 1.848, 3.142, 0.149, 0.298, 0.137, 0.04)
        b.glow(color, s * (game.gap + 0.072), 1.46, -0.04, 0.044, 2.77, 0.021)
      }
    }
    if (game.latched) {
      for (const s of [-1, 1])
        b.glow(0xa4ff5a, train.position.x + s * 1.848, 3.142, 0.149, 0.298, 0.137, 0.04)
    }
    b.end()
    if (this.previousDoor !== game.cover) {
      this.station.slide(game.cover)
      this.previousDoor = game.cover
    }
    this.renderer.render(this.scene, cam)
  }
}
