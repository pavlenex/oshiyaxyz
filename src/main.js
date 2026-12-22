import './style.css'
import './intro.css'
import { World } from './world.js'
import { Game, levels } from './game.js'
import { Sound } from './audio.js'
import { DT } from './physics.js'
import { complete, readSave, save } from './save.js'

const $ = (id) => document.getElementById(id)
let world
const main = document.querySelector('main')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const profile = readSave()
const reduce = () => profile.reduced ?? reducedMotion.matches
const audio = new Sound()
audio.muted = profile.muted
let record = false
let aimHintShown = false
let contextLost = false
const keys = new Set(),
  tapped = new Set()
const touch = { x: 0, z: 0, push: false, grab: false, seal: false }
const mobile = matchMedia('(pointer: coarse), (max-width: 570px)')
let game,
  announcement = 0
let lastTime = 0,
  stepTimer = 0

let restartTimer = 0
let gameplaySpace = false

function cancelRestart() {
  if (!restartTimer) return
  clearTimeout(restartTimer)
  restartTimer = 0
  if ($('message').textContent === 'HOLD R TO RESTART') {
    announcement = 0
    $('message').classList.remove('show')
  }
}

function resetInput() {
  cancelRestart()
  keys.clear()
  tapped.clear()
  Object.assign(touch, { x: 0, z: 0, push: false, grab: false, seal: false })
  $('stick').firstElementChild.style.transform = ''
}
function pop(d, text, style = '') {
  const [x, y] = world.screen(d.head)
  const el = document.createElement('span')
  el.className = 'pop ' + style
  el.style.left = x + 'px'
  el.style.top = y - 20 + 'px'
  el.textContent = text
  el.onanimationend = () => el.remove()
  $('effects').append(el)
}
function burst(d, n, win = false) {
  if (reduce()) return
  const [x, y] = win ? [innerWidth * 0.5, innerHeight * 0.32] : world.screen(d.chest)
  for (let i = 0; i < n; i++) {
    const a = 6.28 * Math.random(),
      r = (win ? innerWidth * 0.7 : innerHeight * 0.17) * (0.41 + Math.random() * 0.59)
    const el = document.createElement('i')
    el.className = 'spark'
    el.style.cssText =
      'left:' + x + 'px;top:' + y + 'px;background:' + ['#ffcc2e', '#fffcee', '#ff6042', '#ffec7d'][i % 4]
    const tx = Math.cos(a) * r,
      ty = Math.sin(a) * r
    if (win) el.style.zIndex = 2
    $('effects').append(el)
    el.animate(
      [
        { transform: 'scale(0.55)' },
        {
          transform: 'translate(' + tx * 0.65 + 'px,' + ty * 0.65 + 'px) rotate(90deg) scale(1.05)',
          offset: 0.34,
        },
        {
          transform:
            'translate(' + tx + 'px,' + (ty + (win ? innerHeight : 45)) + 'px) rotate(230deg) scale(.3)',
          opacity: 0,
        },
      ],
      { duration: win ? 1550 : 420 },
    ).onfinish = () => el.remove()
  }
}
function message(text, duration = 1) {
  announcement = duration
  $('message').textContent = text
  $('message').classList.add('show')
}
function panel() {
  const paused = game.paused,
    won = game.mode === 'won',
    finished = won && game.index === levels.length - 1
  const showing = paused || won || game.mode === 'lost'
  $('overlay').hidden = !showing
  if (!showing) requestFrame()
  $('pause').disabled = showing
  for (const el of document.querySelectorAll('.touch, #seal')) el.inert = showing
  $('sound').disabled = showing
  if (!showing) return
  resetInput()
  $('tag').textContent = 'Level 0' + (game.index + 1) + '  /  ' + game.level.station
  const full = game.aboard === game.level.count
  const closeTip = mobile.matches
    ? 'Stand in the yellow brackets and hold Close Doors.'
    : 'Stand in the yellow brackets and hold F to close the doors.'
  const jamTip = mobile.matches ? 'Tap Shove if they jam.' : 'Tap Space if they jam.'
  $('heading').textContent = paused
    ? 'Paused'
    : finished
      ? 'Shift complete!'
      : won
        ? 'All aboard!'
        : 'Missed it!'
  $('result').textContent = paused
    ? 'Get everyone aboard and lock the doors.'
    : won
      ? game.elapsed.toFixed(2) +
        's · ' +
        (record ? 'New personal best!' : 'Best ' + (profile.best[game.index] / 1000).toFixed(2) + 's')
      : full
        ? 'Everyone was in, but the doors were still unlocked.'
        : game.aboard + ' of ' + game.level.count + ' aboard before departure.'
  $('tip').textContent = paused
    ? 'Grab, aim at the doors and shove. ' + closeTip + (game.index ? ' ' + jamTip : '')
    : finished
      ? 'You cleared all five stops of the morning rush.'
      : won
        ? 'Next stop, ' +
          levels[game.index + 1].station +
          '. Board ' +
          levels[game.index + 1].count +
          ' and lock the doors in ' +
          levels[game.index + 1].seconds +
          ' seconds. ' +
          jamTip
        : full
          ? closeTip + (game.index ? ' ' + jamTip : '')
          : 'Grab and shove to throw stragglers. Leave a second to lock the doors.'
  $('primary').textContent = paused ? 'Resume' : finished ? 'Play again' : won ? 'Next stop  →' : 'Try Again'
  $('options-panel').hidden = !paused
  $('first').hidden = game.index === 0
  $('primary').focus({ preventScroll: true })
}
function event(name, value) {
  audio.play(name, value)
  switch (name) {
    case 'load':
      resetInput()
      world.setLevel(value)
      requestFrame()
      $('station').textContent = value.level.station
      $('level').textContent = 'LEVEL 0' + (value.index + 1)
      $('total').textContent = value.level.count
      $('effects').replaceChildren()
      $('overlay').hidden = true
      for (const el of document.querySelectorAll('.touch, #seal')) el.inert = false
      $('pause').disabled = $('sound').disabled = false
      $('message').classList.remove('show')
      lastTime = value.time
      announcement = stepTimer = 0
      break
    case 'hit':
      burst(value, 9)
      // Teach the turn once, only after sending someone down the platform.
      if (!aimHintShown && !game.door && game.time > 4 && announcement <= 0 && value.hip.v.z > 2) {
        aimHintShown = true
        message('AIM AT THE DOORS!', 1.4)
      }
      break
    case 'push':
      world.shake = value ? 0.071 : 0.013
      if (value >= 2) pop(game.player, value + '× SHOVE!')
      break
    case 'grab':
      if (!input.push || game.cooldown > DT) pop(value, 'GOTCHA!')
      break
    case 'bump':
      burst(value, value.player ? 14 : 5)
      if (value.player) pop(value, 'OOF!', 'bad')
      world.shake = value.player ? 0.12 : 0.035
      break
    case 'drop':
      pop(value, 'MY PHONE!', 'phone')
      break
    case 'pickup':
      burst(value, 6)
      break
    case 'warning':
      if (value === 1) message('COMING THROUGH!', 0.6)
      break
    case 'sidestep':
      burst(game.player, 11)
      pop(value, 'WHOA!')
      break
    case 'jam':
      world.shake = 0.115
      pop(value, 'JAM!', 'bad')
      break
    case 'lock':
      record = complete(profile, game)
      world.shake = 0.064
      message('DOORS LOCKED!', 1.17)
      break
    case 'missed':
      message('TIME’S UP!', 1.25)
      break
    case 'lastCall':
      message('LAST CALL!', 0.9)
      break
    case 'surge':
      message('CROWD SURGE!', 0.81)
      world.shake = 0.063
      break
    case 'board':
      pop(value, '+1', 'good')
      break
    case 'spill':
      pop(value, '−1', 'bad')
      break
    case 'packed':
    case 'close':
      $('message').classList.remove('show')
      announcement = 0
      break
    case 'won':
      burst(null, 61, true)
      panel()
      break
    case 'lost':
    case 'pause':
      panel()
      break
  }
}
const active = () => !contextLost && game && !game.paused && ['ready', 'playing'].includes(game.mode)
const down = (...codes) => codes.some((k) => keys.has(k) || tapped.has(k))
const input = { x: 0, z: 0, push: false, grab: false, run: false, close: false }
function read() {
  input.x = touch.x + Number(down('KeyD', 'ArrowRight')) - Number(down('KeyA', 'ArrowLeft'))
  input.z = touch.z + Number(down('KeyS', 'ArrowDown')) - Number(down('KeyW', 'ArrowUp'))
  input.run = down('ShiftLeft', 'ShiftRight') || Math.hypot(touch.x, touch.z) > 0.94
  input.push = down('Space', 'Mouse0') || touch.push
  input.grab = down('KeyE', 'Mouse2') || touch.grab
  input.close = down('KeyF') || touch.seal
  tapped.clear()
}
const bindings = [
  'KeyA',
  'KeyW',
  'KeyS',
  'KeyD',
  'ArrowLeft',
  'ArrowUp',
  'ArrowDown',
  'ArrowRight',
  'KeyE',
  'KeyF',
  'Space',
  'ShiftLeft',
  'ShiftRight',
]
function settings() {
  $('sound').classList.toggle('muted', audio.muted)
  $('sound').setAttribute('aria-label', audio.muted ? 'Enable sound' : 'Mute sound')
  $('pause-audio').textContent = audio.muted ? 'Sound off' : 'Sound on'
  $('pause-audio').setAttribute('aria-pressed', String(!audio.muted))
  $('motion').textContent = reduce() ? 'Reduced motion' : 'Full motion'
  $('motion').setAttribute('aria-pressed', String(reduce()))
  if (reduce() && world) world.shake = 0
}
function mute() {
  profile.muted = audio.toggle()
  settings()
  save(profile)
}
$('pause-audio').onclick = mute
$('motion').onclick = () => {
  profile.reduced = !reduce()
  settings()
  save(profile)
}
reducedMotion.addEventListener('change', settings)
settings()
window.addEventListener('keydown', (e) => {
  if (contextLost) return
  // macOS can suppress keyup for keys released while Command is down.
  if (e.metaKey || e.key === 'Meta') {
    resetInput()
    gameplaySpace = false
    return
  }
  if (e.altKey || e.ctrlKey) return
  if (e.code === 'Space' && (gameplaySpace || e.repeat)) {
    e.preventDefault()
    return
  }
  if (!game) {
    if (
      !e.repeat &&
      !$('guide').open &&
      (e.code === 'Enter' || e.code === 'Space') &&
      !document.activeElement?.matches('button, a[href]')
    ) {
      e.preventDefault()
      $('play').click()
    }
    return
  }
  if (
    e.code === 'Space' &&
    document.activeElement?.tagName === 'BUTTON' &&
    (!active() || document.activeElement.matches('.icon:focus-visible'))
  )
    return
  if (bindings.includes(e.code)) e.preventDefault()
  if (e.repeat) return
  audio.unlock()
  if (e.code === 'Escape' || e.code === 'KeyP') game.pause()
  if (e.code === 'KeyM') mute()
  if (e.code === 'KeyR' && active() && !restartTimer) {
    message('HOLD R TO RESTART', 0.75)
    restartTimer = window.setTimeout(() => {
      restartTimer = 0
      if (!active()) return
      const moving = [...keys].filter((code) => /^(Key[WASD]|Arrow|Shift)/.test(code))
      game.load(game.index)
      for (const code of moving) keys.add(code)
    }, 600)
  }
  if (active() && e.code === 'KeyF' && !game.packed) message('BOARD EVERYONE FIRST!')
  if (active() && bindings.includes(e.code)) {
    if (e.code === 'Space') gameplaySpace = true
    keys.add(e.code)
    tapped.add(e.code)
  }
})
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' && gameplaySpace) {
    // Don't let the release of a gameplay key activate a newly focused button.
    gameplaySpace = false
    e.preventDefault()
  }
  if (e.code === 'KeyR') cancelRestart()
  keys.delete(e.code)
})
window.addEventListener('pointerdown', (e) => {
  if (!game) return
  audio.unlock()
  if (e.target === $('game') && e.pointerType === 'touch') e.preventDefault()
})
// A mouse produces a separate down/up pair for each button in a chord.
// Pointer events alone only give us the first down and the last up.
$('game').addEventListener('mousedown', (e) => {
  if (!active() || e.sourceCapabilities?.firesTouchEvents || ![0, 2].includes(e.button)) return
  e.preventDefault()
  keys.add('Mouse' + e.button)
  tapped.add('Mouse' + e.button)
})
window.addEventListener('mouseup', (e) => keys.delete('Mouse' + e.button))
window.addEventListener('pointercancel', (e) => {
  if (e.pointerType === 'touch') return
  for (const code of ['Mouse0', 'Mouse2']) {
    keys.delete(code)
    tapped.delete(code)
  }
})
window.addEventListener('contextmenu', (e) => e.preventDefault())
$('pause').onclick = () => game.pause()
$('sound').onclick = () => {
  mute()
  $('sound').blur()
}
$('primary').onclick = () => game.advance()
$('restart').onclick = () => game.load(game.index)
$('first').onclick = () => {
  profile.stop = 0
  save(profile)
  game.load(0)
}
function blur() {
  gameplaySpace = false
  resetInput()
  if (game && !game.paused && game.mode === 'playing') game.pause()
}
window.addEventListener('blur', blur)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) blur()
})
window.addEventListener('resize', () => {
  if (!game || contextLost) return
  world.resize()
  requestFrame()
})
for (const id of ['grab', 'push', 'stick', 'seal']) {
  const el = $(id)
  function track(e) {
    const bounds = el.getBoundingClientRect()
    const dx = e.clientX - bounds.x - bounds.width / 2,
      dz = e.clientY - bounds.y - bounds.height / 2
    const r = bounds.width * 0.34
    const factor = Math.max(r, Math.hypot(dx, dz))
    touch.x = dx / factor
    touch.z = dz / factor
    el.firstElementChild.style.transform = 'translate(' + touch.x * r + 'px,' + touch.z * r + 'px)'
  }
  el.onpointerdown = (e) => {
    if (!active()) return
    el.setPointerCapture(e.pointerId)
    if (id === 'stick') track(e)
    else {
      touch[id] = true
      // A second press on the door button can clear the jam directly.
      if (id === 'grab') tapped.add('KeyE')
      else if (id === 'seal' && !game.jammed) tapped.add('KeyF')
      else tapped.add('Space')
    }
  }
  el.onpointermove = (e) => {
    if (id === 'stick' && el.hasPointerCapture(e.pointerId)) track(e)
  }
  el.onlostpointercapture = () => {
    if (id === 'stick') {
      touch.x = touch.z = 0
      el.firstElementChild.style.transform = ''
    } else touch[id] = false
  }
}
const moveKeys = document.querySelectorAll('.help span:first-child kbd')
// Point toward a straggler when the third-person camera loses them.
const pointers = Array.from({ length: 9 }, () => {
  const pointer = document.createElement('span')
  pointer.className = 'pointer'
  pointer.hidden = true
  document.querySelector('main').append(pointer)
  return pointer
})
function indicate() {
  pointers.forEach((el, i) => {
    const d = game.crowd[i]
    el.hidden = true
    if (!d || d.boarded || game.mode !== 'playing' || game.paused) return
    const [x, y] = world.screen(d.chest)
    if (x > 6 && x < innerWidth - 6 && y < innerHeight - 30) return
    el.hidden = false
    el.style.left = Math.max(24, Math.min(innerWidth - 24, x)) + 'px'
    el.style.top = Math.max(110, Math.min(innerHeight * 0.78, y)) + 'px'
    el.style.rotate = (x < 6 ? 180 : x > innerWidth - 6 ? 0 : 90) + 'deg'
  })
}
function doorPrompt() {
  const button = $('seal')
  button.hidden = game.mode !== 'playing' || !game.packed || game.paused
  if (button.hidden) {
    touch.seal = false
    return
  }
  const text = game.jammed
    ? mobile.matches
      ? 'JAM! TAP TO SHOVE'
      : 'JAM! SPACE TO SHOVE'
    : !game.atDoor && !game.door
      ? 'GET TO THE DOORS!'
      : mobile.matches
        ? 'HOLD TO CLOSE DOORS'
        : 'HOLD F TO CLOSE DOORS'
  if ($('instruction').textContent !== text) $('instruction').textContent = text
  button.classList.toggle('jam', game.jammed)
  button.style.setProperty('--progress', game.door)
}
function hud() {
  doorPrompt()
  const time = Math.ceil(game.time)
  if (time !== lastTime && time > 0 && time <= 5) audio.play('tick')
  lastTime = time
  $('clock').classList.toggle('warn', time <= 5)
  const label =
    time > 5 ? '0:' + String(time).padStart(2, '0') : (Math.ceil(game.time * 10) / 10).toFixed(1) + 's'
  if ($('time').textContent !== label) $('time').textContent = label
  if (Number($('count').textContent) !== game.aboard) {
    $('count').textContent = game.aboard
    $('progress').classList.remove('bump')
    void $('progress').offsetWidth
    $('progress').classList.add('bump')
  }
  for (const name of ['push', 'grab', 'run', 'close'])
    $('key-' + name).classList.toggle('active', input[name])
  moveKeys.forEach((k) => k.classList.toggle('active', keys.has('Key' + k.textContent)))
}
let previous = 0,
  accumulator = 0,
  time = 0.8,
  pending = false

// No WebGL allocation on the title screen. Completed and paused stops
// only redraw when the viewport changes or play resumes.
function requestFrame() {
  if (pending || contextLost) return
  pending = true
  requestAnimationFrame(frame)
}
function frame(now) {
  pending = false
  if (!game || contextLost) return
  const delta = previous ? Math.min(0.25, Math.max(0, (now - previous) / 1000)) : 0
  previous = now
  accumulator += delta
  while (accumulator >= DT) {
    read()
    game.tick(input)
    if (!game.paused) {
      time += DT
      announcement -= DT
      if (announcement <= 0) $('message').classList.remove('show')
      stepTimer -= DT
      if (game.player.speed > 1.3 && stepTimer < 0 && active()) {
        audio.play('step')
        stepTimer = input.run ? 0.154 : 0.223
      }
    }
    accumulator -= DT
  }
  hud()
  if (reduce()) world.shake = 0
  const running = !game.paused && game.mode !== 'won' && game.mode !== 'lost'
  const alpha = running ? accumulator / DT : 1
  world.render(game, time - (1 - alpha) * DT, delta, alpha)
  indicate()
  if (running) requestFrame()
  else previous = 0
}

function playLabel() {
  $('play').lastElementChild.textContent = profile.stop ? 'Continue' : 'Play now'
  $('play').setAttribute(
    'aria-label',
    profile.stop ? 'Continue at ' + levels[profile.stop].station : 'Play now',
  )
}
playLabel()
function title() {
  playLabel()
  game = null
  resetInput()
  main.hidden = true
  $('intro').hidden = false
  $('play').focus({ preventScroll: true })
}
$('home').onclick = title
$('how').disabled = false
$('how').onclick = () => $('guide').showModal()
$('play').disabled = false
$('play').onclick = () => {
  if (game) return
  if (contextLost) return $('graphics').showModal()
  audio.unlock()
  $('play').disabled = true
  $('play').lastElementChild.textContent = 'Boarding…'
  $('problem').hidden = true
  requestAnimationFrame(() => {
    try {
      if (!world) world = new World($('game'))
      else world.resize()
      previous = accumulator = 0
      time = 0.8
      game = new Game(event, profile.stop)
      for (let i = 0; i < 48; i++) game.tick()
      $('intro').hidden = true
      main.hidden = false
      $('game').focus({ preventScroll: true })
    } catch (e) {
      console.error(e)
      title()
      $('problem').textContent =
        'Couldn’t start 3D graphics. Enable hardware acceleration or try a browser with WebGL 2.'
      $('problem').hidden = false
    } finally {
      playLabel()
      $('play').disabled = false
    }
  })
}
$('graphics').oncancel = (e) => e.preventDefault()
$('reload').onclick = () => location.reload()
$('game').addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  contextLost = true
  previous = accumulator = 0
  blur()
  if (game) $('graphics').showModal()
})
$('game').addEventListener('webglcontextrestored', () => {
  contextLost = false
  $('graphics').close()
  if (game) {
    world.resize()
    requestFrame()
  }
})
