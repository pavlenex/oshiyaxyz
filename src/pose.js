import { Vector3 } from 'three'

// Keep display coordinates separate from the solver. Each puppet gets one
// reusable set of joints, released when the puppet leaves the scene.
const poses = new WeakMap()

function makePose(d) {
  const joints = d.joints.map(() => new Vector3())
  const point = (joint) => joints[d.joints.indexOf(joint)]
  return {
    id: d.id,
    player: d.player,
    passing: d.passing,
    joints,
    hip: point(d.hip),
    chest: point(d.chest),
    head: point(d.head),
    arms: d.arms.map(({ s, shoulder, elbow, hand }) => ({
      s,
      shoulder: point(shoulder),
      elbow: point(elbow),
      hand: point(hand),
    })),
    legs: d.legs.map(({ s, knee, foot }) => ({ s, knee: point(knee), foot: point(foot) })),
  }
}

export function samplePose(d, alpha) {
  let pose = poses.get(d)
  if (!pose) {
    pose = makePose(d)
    poses.set(d, pose)
  }
  for (let i = 0; i < d.joints.length; i++) {
    const j = d.joints[i]
    pose.joints[i].lerpVectors(j.prev, j, alpha)
  }
  // Puppet.turn accumulates shortest-path changes without wrapping yaw.
  pose.yaw = d.previousYaw + (d.yaw - d.previousYaw) * alpha
  pose.speed = d.speed
  pose.limp = d.limp
  pose.boarded = d.boarded
  return pose
}
