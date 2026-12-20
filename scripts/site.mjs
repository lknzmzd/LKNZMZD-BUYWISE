import { readFile, writeFile, mkdir, copyFile, rm, readdir } from 'node:fs/promises'
import { zipSync, unzipSync } from 'fflate'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as icons from 'lucide-react'
import pkg from '../package.json' with { type: 'json' }
const stem = 'LKNZMZD-BuyWise-' + pkg.version
const chrome = stem + '-Chrome.zip'
const repo = 'https://github.com/lknzmzd/LKNZMZD-BUYWISE'
const plain = (f) => readFile(f, 'utf8')
function icon(_, name) {
  if (!icons[name]) throw Error('Missing icon ' + name)
  return renderToStaticMarkup(React.createElement(icons[name], { size: 20, 'aria-hidden': 'true' }))
}
await rm('site', { force: true, recursive: true })
for (const folder of ['site', 'site/downloads', 'site/demo']) await mkdir(folder, { recursive: true })
const html = (await plain('website/home.html'))
  .replace(/\[([A-Z][A-Za-z0-9]+)\]/g, icon)
  .replaceAll('@version@', pkg.version)
  .replaceAll('@repo@', repo)
  .replaceAll('@chrome@', chrome)
const js = (await plain('website/home.js')).replace(/@([A-Z][A-Za-z0-9]+)@/g, icon)
await writeFile('site/index.html', html)
await writeFile('site/home.js', js)
for (const name of ['_headers', '404.html', 'home.css'])
  await copyFile('website/' + name, 'site/' + name)
await copyFile(
  'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  'site/inter.woff2',
)
for (const a of ['headphones.webp', 'bag.svg']) await copyFile('src/' + a, 'site/' + a)
await copyFile('dist/NOTICES.txt', 'site/NOTICES.txt')
for (const a of ['index.html', 'index.css', 'app.js']) await copyFile('dist/' + a, 'site/demo/' + a)
await copyFile('release/' + chrome, 'site/downloads/' + chrome)
const b64 = async (f) => (await readFile(f)).toString('base64')
const payload = JSON.stringify({
  demo: await b64('release/' + stem + '-Demo.html'),
  zip: await b64('release/' + chrome),
})
const css = (await plain('site/home.css'))
  .replaceAll('inter.woff2', 'data:font/woff2;base64,' + (await b64('site/inter.woff2')))
  .replaceAll('headphones.webp', 'data:image/webp;base64,' + (await b64('site/headphones.webp')))
const standalone = html
  .replaceAll('bag.svg', 'data:image/svg+xml;base64,' + (await b64('site/bag.svg')))
  .replace('<link rel="stylesheet" href="home.css">', () => '<style>' + css + '</style>')
  .replace('<script defer src="home.js"></script>', '')
  .replace(
    '</body>',
    () =>
      '<script type="application/json" id="payload">' +
      payload +
      '</script><script>' +
      js +
      '</script></body>',
  )
await writeFile(
  'release/' + stem + '-Website.html',
  standalone + '\n<!--' + (await plain('dist/NOTICES.txt')).replaceAll('--', '- -') + '-->',
)
const files = {}
for (const name of (await readdir('site', { recursive: true, withFileTypes: true })).filter((x) =>
  x.isFile(),
)) {
  const path = (name.parentPath + '/' + name.name).replaceAll('\\', '/').replace(/^site\//, '')
  files[path] = new Uint8Array(await readFile('site/' + path))
}
const zip = zipSync(files, { level: 9, mtime: new Date(2026, 0, 1) })
await writeFile('release/' + stem + '-Cloudflare.zip', zip)
const extracted = unzipSync(zip)
for (const [key, arr] of Object.entries(files))
  if (!Buffer.from(arr).equals(extracted[key])) throw Error('Broken site archive')
if (!extracted['index.html'] || !extracted['_headers'] || !extracted['downloads/' + chrome])
  throw Error('Invalid Cloudflare output')
console.log('Verified', Object.keys(files).length, 'site files.')
