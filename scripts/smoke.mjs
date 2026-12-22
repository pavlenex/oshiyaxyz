// Exercise the production artifact on a project subpath, including the
// assets that must also resolve when the custom domain is enabled.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile, readdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { chromium } from 'playwright-core'
import { gzipSync } from 'node:zlib'
import { levels } from '../src/game.js'

const files = new Map()
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
}
for (const name of await readdir('dist')) {
  assert.ok(types[extname(name)], 'Unexpected Pages asset ' + name)
  files.set(name, await readFile('dist/' + name))
}
const domain = 'https://oshiya.xyz/'
assert.ok(
  files
    .get('robots.txt')
    .toString()
    .includes(domain + 'sitemap.xml'),
)
assert.ok(
  files
    .get('sitemap.xml')
    .toString()
    .includes('<loc>' + domain + '</loc>'),
)
assert.ok(files.get('share.jpg').length > 10000)
const script = [...files.keys()].find((k) => k.endsWith('.js'))
console.log('Game JS, gzip:', Math.round(gzipSync(files.get(script)).length / 1024), 'KiB')
const server = createServer(({ url }, res) => {
  const name = url === '/oshiyaxyz/' ? 'index.html' : url.slice('/oshiyaxyz/'.length)
  if (!url.startsWith('/oshiyaxyz/') || !files.has(name)) return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': types[extname(name)] }).end(files.get(name))
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
let browser
try {
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (!r.ok()) errors.push(r.status() + ' ' + r.url())
  })
  await page.addInitScript({ path: 'node_modules/axe-core/axe.min.js' })
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      throw new Error('Blocked by policy ' + e.violatedDirective + ' ' + e.blockedURI)
    })
  })
  await page.goto('http://127.0.0.1:' + server.address().port + '/oshiyaxyz/')
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), domain)
  const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())
  assert.equal(schema['@type'], 'VideoGame')
  assert.equal(schema.url, domain)
  assert.equal(await page.locator('h1').count(), 1)
  assert.equal(await page.locator('#intro .subtitle, #intro .line').count(), 0)
  assert.match(await page.locator('.pitch').innerText(), /Tokyo train pusher/)
  assert.ok(await page.locator('.art img').evaluate((el) => el.naturalWidth >= 1200))
  assert.deepEqual(
    await page.evaluate(async () => {
      const img = new Image()
      img.src = './share.jpg'
      await img.decode()
      return [img.naturalWidth, img.naturalHeight]
    }),
    [1200, 630],
  )
  async function audit(label) {
    const violations = await page.evaluate(async () => {
      const results = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      })
      return results.violations.map((v) => [v.id, v.impact, v.nodes.map((n) => n.target.join(' '))])
    })
    console.log(label, 'accessibility', violations)
    for (const [id, impact, nodes] of violations)
      if (['critical', 'serious'].includes(impact)) errors.push(id + ' ' + nodes)
  }
  await audit('Title')
  const credit = page.locator('#credit a')
  const profile = 'https://x.com/pavlenex'
  assert.equal(await credit.getAttribute('href'), profile)
  assert.equal(await credit.getAttribute('target'), '_blank')
  assert.equal((await credit.textContent()).trim(), '@pavlenex')
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
    [768, 1024],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height })
    for (const id of ['play', 'how', 'credit a']) {
      assert.ok(
        await page.locator('#' + id).evaluate((el) => {
          const r = el.getBoundingClientRect()
          return (
            r.x >= 0 &&
            r.y >= 0 &&
            r.right <= innerWidth &&
            r.bottom <= innerHeight &&
            el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          )
        }),
        id + ' clipped at ' + width + 'x' + height,
      )
    }
    const how = await page.locator('#how').boundingBox()
    const link = await credit.boundingBox()
    assert.ok(how.y + how.height <= link.y, 'Credit overlaps How to play at ' + width + 'x' + height)
  }
  // Enter on the credit must follow the link instead of starting the game.
  // Intercept the new tab locally so CI never needs the external site.
  await page.context().route(profile, (route) => route.fulfill({ contentType: 'text/html', body: 'Profile' }))
  const [tab] = await Promise.all([page.context().waitForEvent('page'), credit.press('Enter')])
  await tab.waitForURL(profile)
  await tab.close()
  assert.ok(await page.locator('#intro').isVisible())
  await page.locator('#how').click()
  await page.locator('#guide').waitFor()
  await audit('Guide')
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 800, height: 500 })
  await page.locator('#play').click()
  await page.locator('main').waitFor()
  assert.ok(await credit.isHidden())
  const initialTime = '0:' + levels[0].seconds
  assert.equal(await page.locator('#time').innerText(), initialTime)
  await page.keyboard.down('w')
  await page.waitForFunction((t) => document.querySelector('#time').textContent !== t, initialTime)
  await page.keyboard.up('w')
  await page.keyboard.press('Escape')
  await page.locator('#overlay').waitFor()
  await audit('Pause')
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    const issues = await page.evaluate(async () => {
      // Bounding boxes include the opening scale. Check the settled controls
      // after any font or animation changes, including on fast CI runners.
      const panel = document.querySelector('#overlay section')
      await document.fonts.ready
      await Promise.all(panel.getAnimations().map((animation) => animation.finished))
      const bad = []
      for (const el of document.querySelectorAll('.icon, #options-panel button:not([hidden])')) {
        const rect = el.getBoundingClientRect()
        if (rect.width < 44 || rect.height < 44) bad.push([el.id, rect.width, rect.height])
      }
      for (const el of document.querySelectorAll('.route, .score small')) {
        if (parseFloat(getComputedStyle(el).fontSize) < 10) bad.push(el.innerText)
      }
      const score = document.querySelector('.scoreboard').getBoundingClientRect()
      for (const el of document.querySelectorAll('.brand, .options')) {
        const r = el.getBoundingClientRect()
        if (r.bottom > score.top && r.right > score.left && r.left < score.right) bad.push(el.className)
      }
      return bad
    })
    assert.deepEqual(issues, [], 'HUD at ' + width + 'x' + height)
  }
  await page.setViewportSize({ width: 800, height: 500 })
  await page.locator('#restart').click()
  await page.waitForFunction((t) => document.querySelector('#time').textContent === t, initialTime)
  await page.locator('#pause').click()
  await page.locator('#home').click()
  await page.locator('#intro').waitFor()
  assert.deepEqual(errors, [])
  console.log('Production browser checks passed')
} finally {
  await browser?.close()
  server.close()
}
