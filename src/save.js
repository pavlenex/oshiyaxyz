import { levels } from './game.js'

const key = 'oshiya.save.v1'

// Accessing localStorage itself can throw when storage is disabled.
export function readSave() {
  let data
  try {
    data = JSON.parse(localStorage.getItem(key))
  } catch {
    // Play with in-memory progress if the browser blocks storage.
  }
  const stop = data?.stop
  return {
    stop: Number.isInteger(stop) && stop >= 0 && stop < levels.length ? stop : 0,
    muted: data?.muted === true,
    reduced: typeof data?.reduced === 'boolean' ? data.reduced : null,
    best: levels.map((level, index) => {
      const ms = data?.best?.[index]
      return Number.isInteger(ms) && ms > 0 && ms <= level.seconds * 1000 ? ms : null
    }),
  }
}

export function save(profile) {
  try {
    localStorage.setItem(key, JSON.stringify(profile))
  } catch {
    // The in-memory profile is still usable in this tab.
  }
}

// The manual latch is the finish line. The departing train is a cutscene.
export function complete(profile, game) {
  const ms = Math.round(game.elapsed * 1000)
  const previous = profile.best[game.index]
  const record = previous === null || ms < previous
  if (record) profile.best[game.index] = ms
  profile.stop = (game.index + 1) % levels.length
  save(profile)
  return record
}
