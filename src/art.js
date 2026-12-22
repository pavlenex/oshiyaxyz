import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
export const V = T.Vector3,
  Q = T.Quaternion
const up = new V(0, 1, 0)
const pos = new V(),
  scale = new V(),
  rot = new Q(),
  m = new T.Matrix4(),
  euler = new T.Euler()
const colors = new Map()
const color = (c) => {
  if (!colors.has(c)) colors.set(c, new T.Color(c))
  return colors.get(c)
}
export const turn = (x = 0, y = 0, z = 0) => new Q().setFromEuler(euler.set(x, y, z, 'YXZ'))
export const yaw = (y) => new Q().setFromAxisAngle(up, y)
export const along = (a, b) => new Q().setFromUnitVectors(up, new V().subVectors(b, a).normalize())

const geo = {
  ball: new T.SphereGeometry(0.5, 18, 12),
  bead: new T.SphereGeometry(0.5, 10, 7),
  box: new T.BoxGeometry(1, 1, 1),
  bevel: new RoundedBoxGeometry(1, 1, 1, 1, 0.085),
  puff: new RoundedBoxGeometry(1, 1, 1, 2, 0.28),
  cyl: new T.CylinderGeometry(0.5, 0.5, 1, 24),
  rod: new T.CylinderGeometry(0.5, 0.5, 1, 10),
  skirt: new T.CylinderGeometry(0.36, 0.5, 1, 22),
  coat: new T.CylinderGeometry(0.5, 0.425, 1, 22),
  rim: new T.TorusGeometry(0.435, 0.065, 7, 24),
  chain: new T.TorusGeometry(0.47, 0.03, 6, 24),
}
// Only positions and normals are used by the untextured models. Share
// bevel vertices and simplify distant extras to reduce vertex work on phones.
function smoothBox(shape) {
  shape.deleteAttribute('uv')
  return mergeVertices(shape)
}
geo.puff = smoothBox(geo.puff)
geo.bevel = smoothBox(geo.bevel)
const distant = {
  ...geo,
  ball: new T.SphereGeometry(0.5, 9, 6),
  bead: new T.SphereGeometry(0.5, 7, 4),
  cyl: new T.CylinderGeometry(0.5, 0.5, 1, 10),
  rod: new T.CylinderGeometry(0.5, 0.5, 1, 7),
  skirt: new T.CylinderGeometry(0.36, 0.5, 1, 12),
  coat: new T.CylinderGeometry(0.5, 0.425, 1, 12),
  rim: new T.TorusGeometry(0.435, 0.065, 5, 14),
  puff: smoothBox(new RoundedBoxGeometry(1, 1, 1, 1, 0.28)),
}
const mat = new T.MeshStandardMaterial({ roughness: 0.72, metalness: 0.015 })
const background = new T.MeshLambertMaterial()
const lamp = new T.MeshBasicMaterial()

// Batch the same primitive across every puppet. No scene-graph churn when
// a pair of articulated limbs changes position.
export class Batch {
  constructor(scene, shadow = true, extra = false) {
    this.scene = scene
    this.shadow = shadow
    this.extra = extra
    this.parts = {}
    this.base = new T.Matrix4()
  }
  begin() {
    for (const obj of Object.values(this.parts)) obj.count = 0
  }
  end() {
    for (const obj of Object.values(this.parts)) {
      // Only the packed prefix of each instance buffer is drawn. Avoid
      // sending thousands of unused matrices and colours every frame.
      if (!obj.count) continue
      for (const attr of [obj.instanceMatrix, obj.instanceColor]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, obj.count * attr.itemSize)
        attr.needsUpdate = true
      }
    }
  }
  at(point, orientation, fn) {
    const prev = this.base
    this.base = new T.Matrix4().compose(point, orientation, scale.set(1, 1, 1)).premultiply(prev)
    fn()
    this.base = prev
  }
  shape(type, c, x, y, z, w, h, d, q, lit = false) {
    const key = type + (lit ? '_glow' : '')
    let obj = this.parts[key]
    if (!obj) {
      const capacity = type === 'bead' || type === 'box' ? 2400 : 1200
      obj = this.parts[key] = new T.InstancedMesh(
        (this.extra ? distant : geo)[type],
        lit ? lamp : this.extra ? background : mat,
        capacity,
      )
      obj.count = 0
      obj.castShadow = this.shadow && !lit
      obj.receiveShadow = !lit && !this.extra
      obj.frustumCulled = false
      this.scene.add(obj)
    }
    m.compose(pos.set(x, y, z), q ?? rot.identity(), scale.set(w, h, d)).premultiply(this.base)
    obj.setColorAt(obj.count, color(c))
    obj.setMatrixAt(obj.count++, m)
  }
  box(...args) {
    this.shape('box', ...args)
  }
  round(...args) {
    this.shape('bevel', ...args)
  }
  soft(...args) {
    this.shape('puff', ...args)
  }
  ball(...args) {
    this.shape('ball', ...args)
  }
  dot(...args) {
    this.shape('bead', ...args)
  }
  cylinder(...args) {
    this.shape('cyl', ...args)
  }
  glow(...args) {
    this.shape('box', ...args.slice(0, 7), args[7], true)
  }
  line(c, a, b, width, type = 'rod') {
    this.shape(
      type,
      c,
      (a.x + b.x) * 0.5,
      (a.y + b.y) * 0.5,
      (a.z + b.z) * 0.5,
      width,
      a.distanceTo(b),
      width,
      along(a, b),
    )
  }
}

export function paint(width, height, draw) {
  const el = document.createElement('canvas')
  el.width = width
  el.height = height
  const g = el.getContext('2d')
  draw(g, width, height)
  const map = new T.CanvasTexture(el)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}
export function decal(scene, map, x, y, z, w, h, q, lit = true, alpha = false) {
  const Material = lit ? T.MeshBasicMaterial : T.MeshLambertMaterial
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new Material({
      map,
      transparent: alpha,
      depthWrite: !alpha,
    }),
  )
  mesh.receiveShadow = !lit
  mesh.position.set(x, y, z)
  if (q) mesh.quaternion.copy(q)
  scene.add(mesh)
  return mesh
}
