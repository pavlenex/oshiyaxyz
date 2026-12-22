// Feed real browser events to the offline release and advance its fixed-step
// loop deterministically. No game state is exported to the browser tests.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { levels } from '../src/game.js'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 720, height: 460 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      throw new Error('Blocked by policy ' + e.violatedDirective + ' ' + e.blockedURI)
    })
    let next,
      now = 1000
    window.requestAnimationFrame = (fn) => {
      next = fn
    }
    window.advanceFrames = (n, ms) => {
      for (let i = 0; i < n; i++) {
        now += ms
        const fn = next
        next = null
        if (fn) fn(now)
      }
    }
  })
  const step = (n = 1, ms = 25) => page.evaluate(([n, ms]) => window.advanceFrames(n, ms), [n, ms])
  const press = (id) => page.locator('#' + id).click({ force: true })
  const active = (name) => page.locator('#key-' + name).evaluate((el) => el.classList.contains('active'))
  const shown = (id) => page.locator('#' + id).isVisible()
  const tick = () => page.locator('#time').innerText()
  await page.goto(new URL('../offline/Oshiya.html', import.meta.url).href)
  await press('play')
  await step(3)
  await page.mouse.move(350, 200)
  const left = { button: 'left' },
    right = { button: 'right' }
  // Walk up to the centre rider, catch them and throw with a mouse chord.
  await page.keyboard.down('w')
  await page.mouse.down(right)
  await step(2, 150)
  await page.mouse.down(left)
  await step()
  await page.mouse.up(left)
  await page.mouse.up(right)
  await page.keyboard.up('w')
  await step(2, 220)
  assert.equal(await page.locator('#count').innerText(), '1')
  await page.keyboard.press('Escape')
  await page.locator('#restart').evaluate((button) => button.click())
  await step(2)
  await page.keyboard.down('w')
  await page.keyboard.down('e')
  await step(2, 150)
  await page.keyboard.up('w')
  await page.keyboard.down('s')
  await page.keyboard.press('Space')
  await step()
  assert.equal(await page.locator('#message.show').innerText({ timeout: 2000 }), 'AIM AT THE DOORS!')
  await page.keyboard.up('e')
  await page.keyboard.up('s')
  await page.keyboard.press('Escape')
  await page.locator('#restart').evaluate((button) => button.click())
  await step(2)
  for (const [a, b] of [
    [right, left],
    [left, right],
  ]) {
    await page.mouse.down(a)
    await step()
    await page.mouse.down(b)
    await step()
    assert.ok((await active('push')) && (await active('grab')))
    await page.mouse.up(a)
    await step()
    assert.equal(await active('push'), b === left)
    assert.equal(await active('grab'), b === right)
    await page.mouse.up(b)
    await step()
    assert.ok(!(await active('push')) && !(await active('grab')))
  }
  await page.keyboard.down('w')
  await step(6, 230)
  const before = await tick()
  await page.keyboard.press('r')
  await step()
  assert.equal(await tick(), before)
  await page.keyboard.down('r')
  await page.waitForTimeout(680)
  await step()
  await page.keyboard.up('r')
  assert.equal(await tick(), '0:' + levels[0].seconds)
  assert.ok(
    await page
      .locator('.help kbd')
      .first()
      .evaluate((k) => k.classList.contains('active')),
  )
  await page.keyboard.down('Meta')
  await page.keyboard.up('Meta')
  await step()
  assert.ok(
    !(await page
      .locator('.help kbd')
      .first()
      .evaluate((k) => k.classList.contains('active'))),
  )
  await page.keyboard.up('w')
  // A repeat and keyup from the round must not activate Try again.
  await page.keyboard.down('Space')
  await step((levels[0].seconds + 3) * 4, 250)
  assert.ok(await shown('overlay'))
  await page.keyboard.down('Space')
  await page.keyboard.up('Space')
  await step()
  assert.ok(await shown('overlay'))
  await page.keyboard.press('Space')
  await step(2)
  assert.ok(!(await shown('overlay')))
  // Losing the graphics device must freeze time even if a key is pressed.
  await page.keyboard.press('w')
  await step(7, 180)
  const frozen = await tick()
  await page.evaluate(() => {
    window.device = document.querySelector('#game').getContext('webgl2').getExtension('WEBGL_lose_context')
    window.device.loseContext()
  })
  await page.waitForFunction(() => document.getElementById('graphics').open, null, { polling: 50 })
  await page.keyboard.press('p')
  await step(10, 250)
  assert.equal(await tick(), frozen)
  await page.evaluate(() => window.device.restoreContext())
  await page.waitForFunction(() => !document.getElementById('graphics').open, null, { polling: 50 })
  await step(4, 250)
  assert.ok(await shown('overlay'))
  assert.equal(await tick(), frozen)
  await press('pause-audio')
  await press('motion')
  const muted = () => page.locator('#sound').getAttribute('aria-label')
  assert.equal(await muted(), 'Enable sound')
  const motion = await page.locator('#motion').innerText()
  await press('primary')
  await step(8, 250)
  assert.notEqual(await tick(), frozen)
  await page.reload()
  await press('play')
  await step(3)
  assert.equal(await muted(), 'Enable sound')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('#motion').innerText(), motion)

  // Simulate a browser with no WebGL and no storage. The title must work.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Storage disabled')
      },
    })
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : getContext.call(this, type, ...args)
    }
  })
  await page.reload()
  await press('play')
  await step()
  assert.ok(await shown('problem'))
  assert.ok(await shown('intro'))
  assert.ok(!(await shown('time')))
  await press('how')
  assert.ok(await shown('guide'))
  assert.deepEqual(errors, [])
  console.log(
    'Mouse chords, shortcut reset, restart, held Space, graphics recovery, options and fallback passed',
  )
} finally {
  await browser.close()
}
