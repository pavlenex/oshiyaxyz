import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Puppet, simulate } from '../src/physics.js'
import { samplePose } from '../src/pose.js'

test('intermediate frames follow the body without changing the simulation', () => {
  const body = new Puppet(-1, 0, 3, 0)
  body.turn(Math.PI / 2, 1)
  body.kick(3, 2, 0)
  simulate([body])
  const snapshot = body.joints.map((j) => [j.toArray(), j.prev.toArray(), j.v.toArray()])
  const pose = samplePose(body, 0)
  assert.ok(pose.hip.equals(body.hip.prev))
  assert.equal(pose.yaw, 0)
  const hand = body.arms[1].hand
  assert.equal(samplePose(body, 0.5), pose)
  assert.equal(pose.yaw, Math.PI / 4)
  assert.ok(pose.arms[1].hand.distanceTo(hand.prev.clone().lerp(hand, 0.5)) < 1e-8)
  samplePose(body, 1)
  assert.ok(pose.legs[0].foot.distanceTo(body.legs[0].foot) < 1e-8)
  assert.deepEqual(
    body.joints.map((j) => [j.toArray(), j.prev.toArray(), j.v.toArray()]),
    snapshot,
  )
})
