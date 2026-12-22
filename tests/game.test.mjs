import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, idle, levels } from '../src/game.js'
import { MAX_RUNNERS } from '../src/traffic.js'
import { DT, Puppet, simulate } from '../src/physics.js'

function run(game, ticks, input = idle) {
  for (let i = 0; i < ticks; i++) game.tick(input)
}

test('the idle scene is alive without using up the clock, and pausing freezes motion', () => {
  const g = new Game()
  const head = g.player.head.clone()
  run(g, 180)
  assert.equal(g.mode, 'ready')
  assert.equal(g.time, g.level.seconds)
  assert.ok(head.distanceTo(g.player.head) > 0.01)
  run(g, 24, { ...idle, z: -1 })
  assert.equal(g.mode, 'playing')
  assert.ok(g.player.hip.z < 3.6)
  g.pause()
  const t = g.time,
    p = g.player.hip.clone()
  run(g, 60, { ...idle, push: true, z: 1 })
  assert.equal(g.time, t)
  assert.ok(p.equals(g.player.hip))
  g.advance()
  g.tick()
  assert.ok(g.time < t)
})

test('inertial limbs tumble on impact, keep their joints, and regain balance', () => {
  const rider = new Puppet(0, 0.1, 3, 0)
  rider.kick(0.4, 2, -7, 0.67)
  let lowest = 2
  for (let i = 0; i < 150; i++) {
    rider.drive(0, 0, rider.limp > 0 ? 1.5 : 5)
    simulate([rider])
    lowest = Math.min(lowest, rider.head.y)
    for (const j of rider.joints) assert.ok(j.y >= j.radius)
    for (const [a, b, len] of rider.bones) assert.ok(a.distanceTo(b) < len * 1.35)
  }
  assert.ok(lowest < 0.7)
  assert.ok(rider.head.y > 1.3)
})

test('grab attaches both hands, follows a drag, releases on a throw and can be dropped', () => {
  const g = new Game()
  run(g, 48)
  for (let i = 0; i < 80 && !g.grabbed; i++) g.tick({ ...idle, z: -1, grab: true })
  const d = g.grabbed
  assert.ok(d)
  const x = d.hip.x
  run(g, 30, { ...idle, x: 1, grab: true })
  assert.ok(d.hip.x > x + 0.3)
  for (const a of g.player.arms) assert.ok(a.hand.distanceTo(d.chest) < 0.45)
  g.tick({ ...idle, z: -1, grab: true, push: true })
  assert.equal(g.grabbed, null)
  assert.ok(d.limp > 0)
  assert.ok(d.chest.v.z < 0)
  run(g, 2)
  assert.equal(g.grabLock, false)
})

test('a rush can eject a passenger and undo a point', () => {
  const events = []
  const g = new Game((name) => events.push(name))
  run(g, 48)
  run(g, 115, { ...idle, z: -1, push: true })
  assert.ok(g.aboard > 0 && g.aboard < g.level.count)
  run(g, 60 * 12)
  assert.ok(events.includes('surge'))
  assert.ok(events.includes('spill'))
  assert.equal(g.aboard, events.filter((n) => n === 'board').length - g.spills)
})

test('missing the deadline closes the doors and retry resets the same stop', () => {
  const g = new Game()
  g.load(2)
  g.tick({ ...idle, push: true })
  run(g, Math.round(g.level.seconds / DT))
  assert.equal(g.mode, 'missed')
  assert.ok(g.door < 1)
  run(g, 45)
  assert.equal(g.mode, 'departing')
  assert.ok(g.departure > 0)
  run(g, 82)
  assert.equal(g.mode, 'lost')
  assert.equal(g.time, 0)
  assert.equal(g.door, 1)
  g.advance()
  assert.equal(g.index, 2)
  assert.equal(g.aboard, 0)
  assert.equal(g.mode, 'ready')
  assert.equal(g.door, 0)
  assert.equal(g.departure, 0)
})

test('a crossing commuter can be dodged or shoved, then runs off without scoring', () => {
  for (const response of ['stay', 'dodge', 'shove']) {
    const events = []
    const g = new Game((name, value) => {
      if (name !== 'bump' || value.player) events.push(name)
    })
    run(g, 48)
    g.tick({ ...idle, push: true })
    for (let i = 0; i < 120 && !g.traffic.waves; i++) g.tick()
    const traffic = g.traffic,
      runner = traffic.runners[0]
    assert.ok(events.includes('warning'))
    assert.ok(runner.wait > 0)
    assert.ok(runner instanceof Puppet)
    assert.ok(!g.crowd.includes(runner))
    const lane = runner.lane
    const wait = runner.wait
    g.pause()
    run(g, 30)
    assert.equal(runner.wait, wait)
    g.pause()
    if (response === 'dodge') run(g, 30, { ...idle, z: -1 })
    else run(g, 30)
    assert.equal(runner.lane, lane)
    for (let i = 0; i < 80; i++) {
      const close = Math.abs(runner.hip.x - g.player.hip.x) < 1.1
      g.tick({ ...idle, push: response === 'shove' && close })
    }
    assert.ok(events.includes('footfall'))
    assert.equal(events.includes('bump'), response === 'stay')
    assert.equal(events.includes('sidestep'), response === 'shove')
    if (response === 'stay') assert.ok(g.player.limp > 0)
    if (response === 'shove') assert.ok(runner.limp > 0)
    run(g, 115)
    assert.ok(!traffic.runners.includes(runner))
    assert.ok(runner.hip.x > 9)
    // A runner can knock a waiting passenger through the doorway.
    assert.equal(runner.boarded, false)
    assert.equal(g.aboard, g.crowd.filter((d) => d.boarded).length)
    assert.equal(g.aboard, events.filter((name) => name === 'board').length - g.spills)
    run(g, 60)
    assert.ok(traffic.runners.some((d) => d.dir === -1))
    g.load(0)
    assert.equal(g.traffic.runners.length, 0)
    assert.equal(g.stun, 0)
  }
})

test('crossings leave a clear start and build from pairs to trios over the five stops', () => {
  const totals = []
  for (const index of levels.keys()) {
    const warnings = []
    const g = new Game((name) => {
      if (name === 'warning') warnings.push(g.elapsed)
    }, index)
    run(g, 48)
    g.tick({ ...idle, grab: true })
    run(g, Math.round(g.level.seconds / DT))
    assert.equal(warnings.length, 3)
    assert.ok(warnings[0] >= 1.15)
    assert.ok(warnings[1] - warnings[0] >= 5 && warnings[2] - warnings[1] >= 5)
    totals.push(g.traffic.passes)
  }
  assert.deepEqual(totals, [12, 12, 15, 15, 18])
})

test('opposing groups overlap, with only one hard hit lane and a bounded crowd', () => {
  const g = new Game()
  g.load(4)
  run(g, 48)
  g.tick({ ...idle, grab: true })
  let peak = 0
  while (g.mode === 'playing') {
    g.tick()
    const runners = g.traffic.runners
    assert.ok(runners.length <= MAX_RUNNERS)
    assert.ok(runners.filter((d) => d.lead && !d.staggered && d.hip.x * d.dir < 5).length <= 1)
    const visible = runners.filter((d) => Math.abs(d.hip.x) < 4.5)
    if (visible.some((d) => d.dir === 1) && visible.some((d) => d.dir === -1))
      peak = Math.max(peak, visible.length)
    for (const d of runners) assert.ok(!d.boarded && !g.dolls.includes(d))
  }
  assert.ok(peak >= 3)
  assert.ok(g.traffic.passes >= 16)
  const passes = g.traffic.passes
  run(g, 125)
  assert.equal(g.traffic.passes, passes)
})

function phoneChase(emit) {
  const g = new Game(emit)
  run(g, 48)
  g.tick({ ...idle, grab: true })
  run(g, 98)
  return g
}

test('a dropped phone bounces, the owner crouches, and the pickup resumes after pause', () => {
  const events = []
  const g = phoneChase((name) => events.push(name))
  const phone = g.phone
  assert.equal(phone.state, 'loose')
  assert.ok(events.includes('ring') && events.includes('drop') && events.includes('clatter'))
  assert.ok(phone.owner.bend > 0.5)
  assert.ok(phone.position.y < 0.25)
  const before = phone.position.clone()
  g.pause()
  run(g, 60)
  assert.ok(phone.position.equals(before))
  g.pause()
  run(g, 22)
  assert.equal(phone.state, 'found')
  assert.ok(events.includes('pickup'))
  assert.ok(phone.position.distanceTo(phone.hand) < 0.2)
  assert.equal(phone.owner.phoneTarget, null)
  run(g, 40)
  assert.equal(g.phone, null)
})

test('the player can shove a reaching passenger immediately and leave their phone behind', () => {
  const hits = []
  const g = phoneChase((name, value) => {
    if (name === 'hit') hits.push(value)
  })
  const { owner } = g.phone
  assert.ok(owner.phoneTarget)
  g.tick({ ...idle, push: true })
  assert.ok(hits.includes(owner))
  assert.ok(owner.limp > 0)
  assert.equal(owner.phoneTarget, null)
  assert.ok(owner.chest.v.z < 0)
  g.load(0)
  assert.equal(g.phone, null)
  assert.equal(g.drops, 0)
})

test('a moving shoe can send a dropped phone skidding, without changing the score', () => {
  const g = phoneChase()
  const phone = g.phone
  phone.position.set(0, 0.094, 3)
  phone.velocity.set(0, 0, 0)
  phone.cooldown = 0
  g.player.legs[0].foot.copy(phone.position)
  g.player.speed = 4
  g.player.hip.v.set(4, 0, 0)
  const before = g.aboard
  phone.move(g)
  assert.ok(phone.velocity.x > 2 && phone.velocity.y > 1)
  assert.equal(phone.pickup, 0)
  assert.equal(g.aboard, before)
})

test('the cabin is full before boarding and riders make space, then spring back', () => {
  const g = new Game()
  const front = g.cabin.riders.filter((r) => r.row === 0)
  assert.ok(front.filter((r) => Math.abs(r.x) < g.gap).length >= 4)
  assert.ok(g.cabin.riders.length >= 20)
  assert.equal(g.aboard, 0)
  const rider = new Puppet(1, 0.34, -0.28, 0)
  const z = rider.chest.v.z
  g.cabin.resist(rider)
  assert.ok(rider.chest.v.z > z)
  for (let i = 0; i < 60; i++) g.cabin.update([rider])
  const shift = (r) => Math.hypot(r.z - r.homeZ, r.x - r.homeX)
  assert.ok(front.some((r) => shift(r) > 0.3 && r.strain > 0.3))
  assert.ok(g.cabin.riders.some((r) => r.row > 0 && shift(r) > 0.02))
  assert.ok(g.cabin.riders.every((r) => r.z < -0.4))
  for (let i = 0; i < 180; i++) g.cabin.update([])
  assert.ok(front.every((r) => shift(r) < 0.02))
})

function fullTrain(index = 0) {
  const g = new Game()
  g.load(index)
  g.mode = 'playing'
  for (const d of g.crowd) {
    for (const j of d.joints) j.z -= 3.7
    d.boarded = true
  }
  g.aboard = g.level.count
  return g
}
const close = { ...idle, close: true }

test('a full car stays open until the pusher reaches the door and holds close', () => {
  const g = fullTrain()
  run(g, 30, close)
  assert.equal(g.door, 0)
  assert.equal(g.packed, true)
  run(g, 52, { ...idle, z: -1 })
  assert.ok(g.atDoor)
  run(g, 24, close)
  assert.ok(g.cover > 0.3 && g.cover < 0.5)
  g.pause()
  const halfway = g.door
  run(g, 60, close)
  assert.equal(g.door, halfway)
  g.pause()
  run(g, 20)
  assert.equal(g.door, 0)
  run(g, 57, close)
  assert.ok(g.latched)
  const remaining = g.time
  run(g, 90)
  assert.equal(g.mode, 'won')
  assert.equal(g.time, remaining)
})

test('close cannot be used on a partial load even during last call', () => {
  const g = new Game()
  run(g, 50, { ...idle, z: -1 })
  g.time = 3.5
  run(g, 180, close)
  assert.ok(g.finalCall)
  assert.ok(!g.packed)
  assert.equal(g.cover, 0)
  assert.equal(g.mode, 'playing')
})

test('a full load and even a partial close at the deadline still miss the train', () => {
  for (const input of [idle, close]) {
    const g = fullTrain()
    run(g, 52, { ...idle, z: -1 })
    g.time = 0.8
    run(g, 48, input)
    assert.equal(g.aboard, g.level.count)
    assert.equal(g.mode, 'missed')
    assert.ok(g.cover < 1)
    run(g, 125, close)
    assert.equal(g.mode, 'lost')
    assert.equal(g.latched, false)
    g.advance()
    assert.equal(g.index, 0)
    assert.equal(g.departure, 0)
  }
})

test('a jam stalls the panels until a fresh shove, and can be cleared one-handed', () => {
  const g = fullTrain(1)
  run(g, 52, { ...idle, z: -1 })
  run(g, 75, { ...close, push: true })
  assert.ok(g.jammed)
  assert.equal(g.door, 0.5)
  assert.ok(Math.abs(g.blocker.hip.x) < g.gap)
  run(g, 30)
  assert.equal(g.door, 0.5)
  const blocker = g.blocker
  g.tick({ ...idle, push: true })
  assert.equal(g.jammed, false)
  assert.ok(blocker.chest.v.z < 0)
  run(g, 10)
  assert.equal(g.door, 0.5)
  run(g, 32, close)
  assert.ok(g.latched)
  run(g, 90)
  assert.equal(g.mode, 'won')
})

test('waiting outside a full train allows the crowd to push back out', () => {
  const g = fullTrain()
  g.nextWave = 1
  run(g, 120)
  assert.ok(g.spills > 0)
  assert.ok(!g.packed)
  assert.equal(g.cover, 0)
})

test('a wedged door at zero is a miss and retry clears the blockage', () => {
  const g = fullTrain(4)
  run(g, 52, { ...idle, z: -1 })
  run(g, 60, close)
  assert.ok(g.jammed)
  g.time = DT
  g.tick({ ...close, push: true })
  assert.equal(g.mode, 'missed')
  run(g, 125)
  assert.equal(g.mode, 'lost')
  g.advance()
  assert.equal(g.index, 4)
  assert.equal(g.blocker, null)
  assert.equal(g.door, 0)
  assert.equal(g.jammed, false)
  assert.equal(g.latched, false)
})

test('holding forward and shove alone cannot clear the shift', () => {
  const g = new Game()
  g.load(4)
  run(g, 48)
  run(g, 60 * (g.level.seconds + 2), { ...idle, z: -1, push: true })
  assert.equal(g.mode, 'lost')
  assert.ok(g.traffic.passes >= 4)
})

// Make decisions five times per second. Sprint to stragglers and use grab
// plus shove when close. Only send inputs, without changing the simulation.
test('all five stops are playable and the final one loops back to Shibuya', () => {
  const g = new Game()
  for (let index = 0; index < levels.length; index++) {
    assert.equal(g.index, index)
    if (index) {
      assert.ok(g.level.count > levels[index - 1].count)
      assert.ok(g.level.seconds < levels[index - 1].seconds)
    }
    run(g, 48)
    for (let frame = 0; frame < 5 * (g.level.seconds + 2); frame++) {
      const p = g.player.hip
      const d = g.crowd.filter((d) => !d.boarded).sort((a, b) => a.hip.distanceTo(p) - b.hip.distanceTo(p))[0]
      if (d) {
        const dx = d.hip.x - p.x,
          dz = d.hip.z - p.z + 0.5,
          dist = Math.hypot(dx, dz)
        // Turn back toward the doorway before throwing. Chasing a rider
        // while throwing in the direction of travel sends them away.
        const aim = !!g.grabbed || d.chest.distanceTo(g.player.chest) < 1.4
        run(g, 12, {
          x: aim ? (Math.abs(d.hip.x) > 1 ? -Math.sign(d.hip.x) : 0) : Math.sign(dx),
          z: aim ? -1 : Math.sign(dz),
          push: aim,
          grab: !g.grabLock,
          run: dist > 1.85,
        })
      } else {
        run(g, 12, {
          ...idle,
          close: true,
          x: Math.abs(p.x) > 0.5 ? -Math.sign(p.x) : 0,
          z: -1,
          run: true,
          push: g.jammed,
        })
      }
      if (['lost', 'won'].includes(g.mode)) break
    }
    assert.equal(g.mode, 'won', g.level.station)
    assert.ok(g.latched && g.time > 0)
    assert.equal(g.aboard, g.level.count)
    assert.equal(g.door, 1)
    for (const d of g.dolls) {
      for (const j of d.joints) {
        assert.ok((d.player ? j.z : -j.z) > j.radius, 'a limb is caught in the doors')
      }
    }
    g.advance()
  }
  assert.equal(g.index, 0)
  assert.equal(g.mode, 'ready')
})

test('throwing uses the stick or facing even when it points away from the train', () => {
  for (const [x, z, yaw, axis, sign] of [
    [0, 1, Math.PI, 'z', 1],
    [0, 0, 0, 'z', 1],
    [-1, 0, 0, 'x', -1],
    [0, 0, Math.PI, 'z', -1],
  ]) {
    const g = new Game()
    const d = g.crowd[2]
    g.grabbed = d
    g.player.yaw = yaw
    g.push(x, z)
    assert.ok(d.hip.v[axis] * sign > 8)
    if (sign > 0) assert.equal(d.help, 0)
  }
})

test('missing a stationary shove gives no free lunge', () => {
  const g = new Game()
  g.push(0, 0)
  assert.equal(g.hits, 0)
  assert.equal(g.player.hip.v.length(), 0)
})

test('the guard can drag and turn without overstretching either forearm', () => {
  const g = new Game()
  run(g, 48)
  let held = 0
  for (let i = 0; i < 145; i++) {
    g.tick({ ...idle, grab: true, x: i < 25 ? 0 : i % 36 < 18 ? 1 : -1, z: i < 25 ? -1 : 0 })
    if (!g.grabbed) continue
    held++
    for (const a of g.player.arms) {
      assert.ok(a.shoulder.distanceTo(a.elbow) < a.upper * 1.12)
      assert.ok(a.hand.distanceTo(a.elbow) < a.lower * 1.12)
    }
  }
  assert.ok(held > 45)
})
