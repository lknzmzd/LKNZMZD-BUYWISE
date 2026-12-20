import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import pkg from '../package.json' with { type: 'json' }
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  headless: true,
})
const ctx = await browser.newContext({ acceptDownloads: true })
ctx.setDefaultTimeout(15000)
const errors = []
ctx.on('page', (p) => {
  p.on('pageerror', (err) => errors.push(err.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
})
const base = 'https://lknzmzd-buywise.pages.dev'
const stem = 'LKNZMZD-BuyWise-' + pkg.version
const zip = await readFile('release/' + stem + '-Chrome.zip')
const csp = (await readFile('site/_headers', 'utf8'))
  .split('Content-Security-Policy: ')[1]
  .split('\n')[0]
const ext = 'https://extension.test'
const id = 'abcdefghijklmnopabcdefghijklmnop'
const state = {}
const opened = []
let receive
globalThis.chrome = {
  runtime: {
    getURL: (file) => ext + '/' + file,
    onMessageExternal: {
      addListener(fn) {
        receive = fn
      },
    },
  },
  storage: {
    local: {
      get: async (k) => ({ [k]: state[k] }),
      remove: async (k) => {
        delete state[k]
      },
    },
  },
  tabs: { create: async ({ url }) => opened.push(url) },
}
await import('../dist/link.js')
async function command(action, patch = {}, payload = {}) {
  return new Promise((resolve) => {
    if (
      !receive(
        { app: 'buywise-v1', action, ...payload },
        { frameId: 0, tab: { active: true }, origin: base, url: base + '/', ...patch },
        resolve,
      )
    )
      resolve({ ok: false })
  })
}
await ctx.route(/^https:\/\//, (route) => {
  const u = new URL(route.request().url())
  assert([base, ext].includes(u.origin))
  const file =
    (u.origin === ext ? 'dist' : 'site') + u.pathname + (u.pathname.endsWith('/') ? 'index.html' : '')
  return route.fulfill({
    path: path.resolve(file),
    headers:
      u.origin === base
        ? {
            'Content-Security-Policy': csp,
            ...(file.endsWith('.zip') ? { 'Content-Disposition': 'attachment' } : {}),
          }
        : {},
  })
})
try {
  const p = await ctx.newPage()
  await p.exposeFunction('relay', async (extensionId, msg) =>
    extensionId === id ? command(msg.action) : { ok: false },
  )
  await p.addInitScript(() => {
    Object.assign(window.chrome ?? (window.chrome = {}), {
      runtime: { sendMessage: (id, msg) => window.relay(id, msg) },
    })
  })
  for (const url of [
    pathToFileURL(path.resolve('release/' + stem + '-Website.html')).href,
    base + '/',
  ]) {
    console.log('Testing', url)
    await p.goto(url)
    assert.equal(await p.locator('.product').count(), 2)
    await p.locator('#next').click()
    assert.match(await p.locator('#pair').innerText(), /Sennheiser/)
    await p.locator('#prev').click()
    await p.locator('#start').click()
    const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#download').click()])
    console.log(download.suggestedFilename(), await download.failure())
    assert((await readFile(await download.path())).equals(zip))
    await p.keyboard.press('Escape')
    const [demo] = await Promise.all([
      ctx.waitForEvent('page'),
      p.locator('.buttons [data-demo]').click(),
    ])
    await demo.locator('.winner').waitFor()
    assert.equal(await demo.locator('.product').count(), 3)
    await demo.close()
    await p.locator('#link').click()
    await p.locator('#retry').click()
    await p
      .locator('#feedback')
      .filter({ hasText: /connect/i })
      .waitFor()
    await p.keyboard.press('Escape')
    await p.getByText('Privacy', { exact: true }).first().click()
    await p.locator('#privacy[open]').waitFor()
    await p.keyboard.press('Escape')
    for (const width of [320, 390, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 900 })
      await p.evaluate(async () => {
        await document.fonts.ready
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      })
      assert(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow at ' + width,
      )
    }
  }
  console.log(
    'Online and offline versions passed. Verified ZIP bytes, demo launch, privacy, gallery, setup and five screen widths.',
  )
  assert.deepEqual(await command('dashboard'), { ok: false })
  const popup = await ctx.newPage()
  await popup.exposeFunction('getLocal', (key) => ({ [key]: state[key] }))
  await popup.exposeFunction('setLocal', (data) => {
    Object.assign(state, data)
  })
  await popup.exposeFunction('inject', async (source, args) => [
    { result: await p.evaluate('(' + source + ')(...' + JSON.stringify(args || []) + ')') },
  ])
  await popup.addInitScript(
    ({ base, id }) => {
      const fns = []
      Object.assign(window.chrome ?? (window.chrome = {}), {
        runtime: { id },
        tabs: { query: async () => [{ id: 123, url: base + '/' }] },
        scripting: { executeScript: ({ func, args }) => window.inject(func.toString(), args) },
        storage: {
          local: {
            get: (k) => window.getLocal(k),
            set: async (d) => {
              await window.setLocal(d)
              fns.forEach((fn) => fn(d))
            },
            onChanged: { addListener: (fn) => fns.push(fn), removeListener: () => {} },
          },
        },
      })
    },
    { base, id },
  )
  await popup.goto(ext + '/popup.html')
  await popup.getByRole('button', { name: 'Connect website' }).click()
  await popup.getByText('Website connected').waitFor()
  await p.locator('#link').filter({ hasText: 'Connected' }).waitFor()
  await p.reload()
  await p.locator('#link').filter({ hasText: 'Connected' }).waitFor()
  for (const action of ['dashboard', 'saved', 'new'])
    await p.locator('.tools [data-action="' + action + '"]').click()
  await p.locator('#toast').waitFor()
  assert.deepEqual(opened, [ext + '/index.html', ext + '/index.html#saved', ext + '/index.html#new'])
  for (const [i, url] of opened.entries()) {
    await popup.goto('about:blank')
    await popup.goto(url)
    await popup.locator(['.empty', '.saved', 'dialog[open]'][i]).waitFor()
  }
  for (const patch of [
    { tab: { active: false } },
    { frameId: 2 },
    { url: 'http://lknzmzd-buywise.pages.dev/' },
    { origin: 'https://other.workers.dev', url: 'https://other.workers.dev/' },
    { id: 'other' },
  ]) {
    assert.equal((await command('dashboard', patch)).ok, false)
  }
  assert.equal((await command('dashboard', {}, { extra: true })).ok, false)
  assert.equal((await command('unrecognized')).ok, false)
  assert.equal(opened.length, 3)
  await p.locator('#link').click()
  await p.locator('#disconnect').click()
  await p.getByText('Website disconnected.').waitFor()
  assert.equal((await command('saved')).ok, false)
  assert.equal(state.website, undefined)
  assert.deepEqual(errors, [])
  console.log(
    'Simulated Chrome pairing, reconnection, all three shortcuts, origin and message checks, and disconnection passed.',
  )
} finally {
  await browser.close()
}
