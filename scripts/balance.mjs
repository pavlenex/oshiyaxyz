// Optional, input-only comparison. Run with "node scripts/balance.mjs".
// Counts stop attempts, not human win rates. Do not change the game clock.
import { Game, idle, levels } from '../src/game.js'

function start(index, wait) {
  const g = new Game()
  g.load(index)
  for (let t = 0; t < wait; t++) g.tick()
  return g
}

function stationary(index, wait) {
  const g = start(index, wait)
  let packed = false
  for (let t = 0; t < g.level.seconds * 60 + 125; t++) {
    g.tick({ ...idle, z: t < 12 ? -1 : 0, grab: t % 15 < 8, push: true })
    packed ||= g.packed
  }
  return { packed, won: g.mode === 'won' }
}

function steer(index, wait, stride, aim) {
  const g = start(index, wait)
  let reaction = 0
  while (g.time && !g.latched) {
    const p = g.player.hip
    const rider = g.crowd
      .filter((d) => !d.boarded)
      .sort((a, b) => a.hip.distanceTo(p) - b.hip.distanceTo(p))[0]
    let input
    if (rider) {
      const dx = rider.hip.x - p.x
      const dz = rider.hip.z - p.z + 0.5
      const dist = Math.hypot(dx, dz)
      const turn = aim && (!!g.grabbed || rider.chest.distanceTo(g.player.chest) < 1.4)
      input = {
        ...idle,
        x: turn ? (Math.abs(rider.hip.x) > 1 ? -Math.sign(rider.hip.x) : 0) : Math.sign(dx),
        z: turn ? -1 : Math.sign(dz),
        push: aim ? turn : true,
        grab: !g.grabLock && (aim || dist < 1.9),
        run: dist > 1.85,
      }
    } else {
      if (g.jammed) reaction++
      input = {
        ...idle,
        x: Math.abs(p.x) > 0.5 ? -Math.sign(p.x) : 0,
        z: -1,
        run: true,
        close: true,
        push: reaction === 3,
      }
    }
    for (let i = 0; i < stride; i++) g.tick(input)
  }
  return g.latched
}

const results = levels.map(({ station }, index) => {
  let packed = 0,
    won = 0,
    aimed = 0,
    chase = 0
  for (let n = 0; n < 30; n++) {
    const outcome = stationary(index, 42 + n * 13)
    if (outcome.packed) packed++
    if (outcome.won) won++
  }
  for (const wait of [48, 107, 180, 301, 437, 592, 759, 919]) {
    for (const stride of [12, 18, 24]) {
      if (steer(index, wait, stride, true)) aimed++
      if (steer(index, wait, stride, false)) chase++
    }
  }
  return { station, packed, won, aimed, chase }
})
console.log('Stationary packed and won out of 30. Aimed and chase latched out of 24.')
console.table(results)
