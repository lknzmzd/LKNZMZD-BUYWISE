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
const errors = []
async function openPage(width = 1366, height = 850) {
  const page = await browser.newPage({ viewport: { width, height }, acceptDownloads: true })
  page.setDefaultTimeout(4000)
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  return page
}
const clickText = (p, s) => p.getByText(s, { exact: true }).first().click()
const clickBtn = (p, s) => p.getByRole('button', { name: s, exact: true }).first().click()
const field = (p, n) => p.locator('[name="' + n + '"]')
const shot = async (p, n) => {
  if (process.env.QA_DIR) await p.screenshot({ path: path.resolve(process.env.QA_DIR, n + '.png') })
}
async function download(p, btn) {
  const [file] = await Promise.all([p.waitForEvent('download'), clickBtn(p, btn)])
  return await readFile(await file.path(), 'utf8')
}
async function demo() {
  const p = await openPage()
  await p.goto(
    pathToFileURL(path.resolve('release/LKNZMZD-BuyWise-' + pkg.version + '-Demo.html')).href,
  )
  await p.locator('.winner').waitFor()
  assert.match(await p.locator('.winner').innerText(), /219.00/)
  assert.equal(await p.locator('.product').count(), 3)
  await p.getByLabel('Sort products').selectOption({ label: 'Lowest total' })
  assert.match(await p.locator('.product').first().innerText(), /Sennheiser/)
  await p.getByRole('switch').click()
  assert.equal(await p.getByText('Noise cancellation').count(), 0)
  await p.getByRole('switch').click()
  await clickText(p, 'Specifications')
  assert.equal(await p.getByText('Battery life', { exact: true }).count(), 0)
  await clickText(p, 'Specifications')
  assert.equal(await p.getByText('Battery life', { exact: true }).count(), 1)
  await p.setViewportSize({ width: 390, height: 844 })
  await clickBtn(p, 'Next product')
  await p.waitForFunction(() => document.querySelector('.scroll').scrollLeft > 110)
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390)
  await shot(p, 'mobile')
  await p.setViewportSize({ width: 1366, height: 900 })
  await p.locator('summary[aria-label^="Actions for"]').first().click()
  await p.locator('.product-menu[open]').getByText('Hide from board').click()
  await p.waitForFunction(() => document.querySelectorAll('.product').length === 2)
  assert.equal(await p.locator('.product').count(), 2)
  await p.locator('nav button').last().click()
  await p.getByLabel('Search products').fill('AudioNest')
  assert.equal(await p.locator('.saved-item').count(), 1)
  await p.locator('.include').click()
  await p.getByLabel('Search products').fill('')
  await shot(p, 'saved')
  await p.locator('nav button').first().click()
  assert.equal(await p.locator('.product').count(), 3)
  assert.match(await download(p, 'Export'), /Bose QuietComfort Ultra/)
  await p.locator('.boards summary').click()
  await clickBtn(p, 'New board')
  await field(p, 'name').fill('Test board')
  await clickBtn(p, 'Create board')
  await p.getByText('Start your comparison').waitFor()
  await clickBtn(p, 'Add product')
  await field(p, 'name').fill('First item')
  await field(p, 'shop').fill('A & B')
  await field(p, 'price').fill('2.456')
  await clickBtn(p, 'Save product')
  await p.getByRole('alert').waitFor()
  await field(p, 'price').fill('24,56')
  await field(p, 'delivery').fill('0')
  await p.locator('input[type="url"]').fill('https://one.test/a?utm_source=abc&sku=red')
  await clickBtn(p, 'Add specification')
  await p.getByLabel('Feature 1').fill('Duration')
  await p.getByLabel('Value 1').fill('45 h')
  await p.getByLabel('Choose local photo').setInputFiles('dist/icon128.png')
  await clickBtn(p, 'Save product')
  await p.getByText('45 h').waitFor()
  assert.match(await p.locator('.amount').innerText(), /24.56/)
  assert.equal(await p.locator('.merchant').getAttribute('href'), 'https://one.test/a?sku=red')
  await p.reload()
  await p.locator('.product-name').click()
  await field(p, 'warranty').fill('2 years')
  await clickBtn(p, 'Save changes')
  await p.getByText('2 years', { exact: true }).waitFor()
  await clickBtn(p, 'Settings')
  const backup = await download(p, 'Download JSON backup')
  assert.equal(JSON.parse(backup).items.length, 4)
  await clickBtn(p, 'Clear local data')
  await clickBtn(p, 'Clear data')
  await p.getByRole('heading', { name: 'My comparison' }).waitFor()
  await clickBtn(p, 'Settings')
  await p
    .locator('input[type=file]')
    .setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await p.getByRole('alert').waitFor()
  await p
    .locator('input[type=file]')
    .setInputFiles({ name: 'restore.json', mimeType: 'application/json', buffer: Buffer.from(backup) })
  await clickBtn(p, 'Replace data')
  await p.locator('.product-name').waitFor()
  await p.locator('.product-menu summary').click()
  await clickBtn(p, 'Delete product')
  await p.locator('dialog').getByText('Delete product', { exact: true }).click()
  await p.getByText('Start your comparison').waitFor()
  await p.locator('.boards summary').click()
  await clickBtn(p, 'Delete board')
  await p.locator('dialog').getByText('Delete board', { exact: true }).click()
  await p.getByRole('heading', { name: 'Wireless headphones' }).waitFor()
  await p.close()
  console.log(
    'Demo passed: desktop, phone, sorting, filters, hiding, export, manual entry, validation, photos, edits, reload, backup, restore, deletion.',
  )
}
async function extensionHarness() {
  // Serve the unmodified dist assets with a small Chrome API test double.
  // Run the serialized extractor in a separate real page for each fixture.
  const shop = await openPage(),
    ext = await openPage(406, 574)
  const manifest = JSON.parse(await readFile('dist/manifest.json', 'utf8'))
  assert.deepEqual(manifest.permissions.sort(), ['activeTab', 'scripting', 'storage'])
  assert.equal(manifest.manifest_version, 3)
  assert(!manifest.host_permissions)
  await shop.route('**/*', (r) =>
    r.fulfill({
      path: path.resolve('tests/fixtures/' + new URL(r.request().url()).pathname.split('/').pop()),
    }),
  )
  await ext.route('**/*', (r) => {
    const url = new URL(r.request().url())
    assert.equal(url.origin, 'https://extension.test')
    return r.fulfill({
      path: path.resolve('dist/' + url.pathname.slice(1)),
      headers: { 'Content-Security-Policy': manifest.content_security_policy.extension_pages },
    })
  })
  await ext.exposeFunction('invokeInShop', async (source) => {
    const result = await shop.evaluate('(' + source + ')()')
    return [{ result }]
  })
  await ext.addInitScript(() => {
    const listeners = new Set()
    Object.assign(window.chrome ?? (window.chrome = {}), {
      runtime: { id: 'fixture', getURL: (path) => 'https://extension.test/' + path },
      tabs: { query: async () => [{ id: 123, url: 'https://shop.test/active' }] },
      scripting: { executeScript: async ({ func }) => window.invokeInShop(func.toString()) },
      storage: {
        local: {
          async get(k) {
            return { [k]: JSON.parse(localStorage.getItem(k) || 'null') ?? undefined }
          },
          async set(data) {
            for (const [k, v] of Object.entries(data)) localStorage.setItem(k, JSON.stringify(v))
            for (const fn of listeners) fn(data)
          },
          onChanged: {
            addListener: (fn) => listeners.add(fn),
            removeListener: (fn) => listeners.delete(fn),
          },
        },
      },
    })
  })
  const popup = 'https://extension.test/' + manifest.action.default_popup
  const dash = 'https://extension.test/index.html'
  await ext.goto(dash)
  await ext.getByText('Start your comparison').waitFor()
  await shop.goto('https://first.test/structured.html?utm_medium=ad')
  await ext.goto(popup)
  await ext.locator('.editor').waitFor()
  await shot(ext, 'popup')
  const priceBox = await field(ext, 'price').boundingBox()
  assert(priceBox.y + priceBox.height < (await ext.locator('.editor-footer').boundingBox()).y)
  assert.equal(await field(ext, 'name').inputValue(), 'Travel Mini')
  assert.equal(await field(ext, 'delivery').inputValue(), '4.9')
  assert.equal(await field(ext, 'returns').inputValue(), '30 days')
  assert.equal(await field(ext, 'warranty').inputValue(), '24 months')
  assert.match(await field(ext, 'terms').inputValue(), /Free Return/)
  assert.equal(await ext.getByLabel('Value 1').inputValue(), '2 L')
  assert.equal(await ext.getByLabel('Value 3').inputValue(), '380 g')
  await clickBtn(ext, 'Save product')
  await ext.getByText('Product saved').waitFor()
  await ext.reload()
  await ext.getByText('Already saved on this board.', { exact: false }).waitFor()
  await clickText(ext, 'Edit saved product')
  await field(ext, 'notes').fill('Verified in cart')
  await clickBtn(ext, 'Save changes')
  await ext.getByText('Product saved').waitFor()
  await shop.goto('https://second.test/meta.html')
  await ext.goto(popup)
  assert.equal(await field(ext, 'name').inputValue(), 'Everyday Pack')
  assert.equal(await field(ext, 'price').inputValue(), '98.75')
  assert.equal(await field(ext, 'delivery').inputValue(), '')
  await clickBtn(ext, 'Save product')
  await ext.getByText('Product saved').waitFor()
  await ext.setViewportSize({ width: 1250, height: 850 })
  await ext.goto(dash)
  await ext.getByText('Everyday Pack', { exact: true }).first().waitFor({ state: 'attached' })
  assert.equal(await ext.locator('.winner').count(), 0)
  assert.match(await ext.locator('.totals').innerText(), /Unknown/)
  await ext.locator('.product-name').last().click()
  await field(ext, 'delivery').fill('0')
  await clickBtn(ext, 'Save changes')
  await ext.locator('.winner').waitFor()
  assert.match(await ext.locator('.winner').innerText(), /94.85/)
  assert.deepEqual(await ext.locator('.merchant').allTextContents(), ['FFirst Store', 'SSecond Shop'])
  assert.match(await ext.locator('table').innerText(), /Verified in cart/)
  await shot(ext, 'fixture')
  await shop.goto('https://third.test/variants.html')
  await ext.goto(popup)
  await ext.getByText('Multiple offers found.', { exact: false }).waitFor()
  assert.equal(await field(ext, 'price').inputValue(), '')
  await shop.goto('https://fourth.test/visible.html')
  await ext.goto(popup)
  assert.equal(await field(ext, 'name').inputValue(), 'City bike')
  assert.equal(await field(ext, 'price').inputValue(), '1249.95')
  assert.equal(await field(ext, 'currency').inputValue(), 'EUR')
  assert.match(await ext.locator('.edit-photo img').getAttribute('src'), /^data:image\/webp/)
  await ext.close()
  await shop.close()
  console.log(
    'Harness passed: built popup and dashboard, Chrome API doubles, two shops, delivery, warranty, returns, specs, duplicate, comparison, ambiguous variants.',
  )
}
try {
  console.log('Headless browser', browser.version())
  await demo()
  await extensionHarness()
  assert.deepEqual(errors, [])
  console.log('No script, resource or CSP errors.')
} finally {
  await browser.close()
}
