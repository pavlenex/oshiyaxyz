import { RepeatWrapping } from 'three'
import { turn, paint, decal } from './art.js'
import { DOOR } from './physics.js'

// The lane is on the platform itself, so its perspective follows the camera.
export function makeLane(scene) {
  const pattern = paint(256, 128, (g, w, h) => {
    g.fillStyle = '#ff4026ac'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#fff5cf'
    g.fillRect(0, 0, w, 5)
    g.fillRect(0, h - 5, w, 5)
    for (const x of [18, 78, 138, 198]) {
      g.beginPath()
      for (const [a, b] of [
        [0, 27],
        [21, 27],
        [54, 64],
        [21, 101],
        [0, 101],
        [32, 64],
      ])
        g.lineTo(x + a, b)
      g.fill()
    }
  })
  // RepeatWrapping makes the direction marks scroll in the direction of travel.
  pattern.wrapS = RepeatWrapping
  const lane = decal(scene, pattern, 0, 0.074, 0, 13, 1.08, turn(-Math.PI / 2), true, true)
  return lane
}

// The painted brackets match the area where the pusher can brace.
export function makeDoorMark(scene) {
  const mark = paint(660, 330, (g, w, h) => {
    g.lineJoin = 'round'
    g.fillStyle = '#ffcf322f'
    g.fillRect(9, 9, w - 18, h - 18)
    for (const side of [-1, 1]) {
      g.save()
      g.translate(w / 2, h / 2)
      g.scale(side, 1)
      g.beginPath()
      g.moveTo(175, -148)
      g.lineTo(313, -148)
      g.lineTo(313, 148)
      g.lineTo(175, 148)
      for (const x of [156, 217]) {
        g.moveTo(x + 48, -60)
        g.lineTo(x, 0)
        g.lineTo(x + 48, 60)
      }
      for (const [width, color] of [
        [34, '#121c30'],
        [19, '#ffdc36'],
      ]) {
        g.strokeStyle = color
        g.lineWidth = width
        g.stroke()
      }
      g.restore()
    }
  })
  return decal(scene, mark, 0, 0.079, 0.975, DOOR * 2, 1.65, turn(-Math.PI / 2), true, true)
}
