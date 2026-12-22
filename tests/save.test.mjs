import { test } from 'node:test'
import assert from 'node:assert/strict'
import { levels } from '../src/game.js'
import { complete, readSave, save } from '../src/save.js'

function storage(t, value) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { ...value, configurable: true })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  })
}

test('bad save data cannot select a nonexistent station or invalid best time', (t) => {
  let raw = 'bad JSON'
  storage(t, { value: { getItem: () => raw } })
  assert.equal(readSave().stop, 0)
  raw = JSON.stringify({ stop: 5, muted: 1, reduced: 'no', best: [0, -3, 8123, 35000, '15'] })
  assert.deepEqual(readSave(), { stop: 0, muted: false, reduced: null, best: [null, null, 8123, null, null] })
})

test('the next stop, settings and fastest time persist across shifts', (t) => {
  const db = new Map()
  storage(t, { value: { getItem: (key) => db.get(key), setItem: (key, value) => db.set(key, value) } })
  const profile = readSave()
  profile.muted = profile.reduced = true
  assert.ok(complete(profile, { index: 0, elapsed: 9.137 }))
  assert.equal(readSave().stop, 1)
  assert.ok(!complete(profile, { index: 0, elapsed: 10.1 }))
  assert.ok(complete(profile, { index: levels.length - 1, elapsed: 12.5 }))
  assert.equal(readSave().stop, 0)
  assert.equal(readSave().best[0], 9137)
  assert.deepEqual(readSave(), profile)
})

test('a blocked storage getter does not prevent play', (t) => {
  storage(t, {
    get() {
      throw new Error('storage is disabled')
    },
  })
  const profile = readSave()
  save(profile)
  complete(profile, { index: 0, elapsed: 8.23 })
  assert.equal(profile.stop, 1)
})
