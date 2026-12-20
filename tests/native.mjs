// Run on a Linux host with full Playwright Chromium and a writable new profile.
import { chromium } from 'playwright'
import { createHash } from 'node:crypto'
import { realpath } from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir = await realpath('dist')
const id = createHash('sha256')
  .update(dir)
  .digest('hex')
  .slice(0, 32)
  .replace(/./g, (x) => String.fromCharCode(97 + parseInt(x, 16)))
const ctx = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  executablePath: process.env.CHROME_PATH || undefined,
  headless: true,
  ignoreDefaultArgs: ['--disable-extensions'],
  args: ['--disable-extensions-except=' + dir, '--load-extension=' + dir],
})
try {
  const page = await ctx.newPage()
  const origin = 'chrome-extension://' + id + '/'
  await page.goto(origin + 'index.html')
  await page.getByText('Start your comparison').waitFor()
  assert.equal(await page.evaluate(() => chrome.runtime.getManifest().version), '1.1.0')
  await page.getByRole('button', { name: 'Add product' }).first().click()
  for (const [key, value] of Object.entries({
    name: 'Native test',
    shop: 'Example',
    price: '12.99',
    delivery: '3',
  })) {
    await page.locator('[name="' + key + '"]').fill(value)
  }
  await page.getByRole('button', { name: 'Save product' }).click()
  await page.locator('.amount').waitFor()
  await page.reload()
  await page.locator('.amount').waitFor()
  assert.match(await page.locator('.amount').innerText(), /15\.99/)
  assert.equal(
    (await page.evaluate(() => chrome.storage.local.get(null)))['lknzmzd-buywise-v1'].items[0].name,
    'Native test',
  )
  await page.goto(origin + 'popup.html')
  await page.locator('form.editor').waitFor()
  console.log('Unpacked extension loaded. Native local storage and manual entry passed.')
} finally {
  await ctx.close()
}
