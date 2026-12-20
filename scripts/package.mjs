import { readFile, writeFile, readdir, stat, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { zipSync, unzipSync } from 'fflate'
import pkg from '../package.json' with { type: 'json' }

const stem = 'LKNZMZD-BuyWise-' + pkg.version
const manifest = JSON.parse(await readFile('dist/manifest.json', 'utf8'))
if (manifest.version !== pkg.version || manifest.manifest_version !== 3)
  throw Error('Manifest mismatch')
await mkdir('release', { recursive: true })
async function collect(root, paths) {
  const files = {}
  async function visit(name) {
    const file = path.join(root, name)
    const details = await stat(file)
    if (details.isDirectory()) {
      for (const entry of (await readdir(file)).sort()) await visit(name + '/' + entry)
    } else {
      files[name] = new Uint8Array(await readFile(file))
    }
  }
  for (const name of paths) await visit(name)
  return files
}
const dist = await collect('dist', (await readdir('dist')).sort())
for (const file of [
  'manifest.json',
  'index.css',
  'app.js',
  manifest.action.default_popup,
  manifest.options_ui.page,
  ...Object.values(manifest.icons),
]) {
  if (!dist[file]?.length) throw Error('Missing ' + file)
}
const source = await collect('.', [
  '.github',
  '.gitignore',
  '.prettierrc',
  'README.md',
  'docs',
  'website',
  'wrangler.jsonc',
  '.nvmrc',
  'index.html',
  'package.json',
  'package-lock.json',
  'public',
  'src',
  'scripts',
  'tests',
  'tsconfig.json',
  'vite.config.ts',
])
for (const [kind, files] of [
  ['Chrome', dist],
  ['Source', source],
]) {
  const bytes = zipSync(files, { level: 9, mtime: new Date(2026, 0, 1) })
  const out = 'release/' + stem + '-' + kind + '.zip'
  await writeFile(out, bytes)
  const result = unzipSync(new Uint8Array(await readFile(out)))
  for (const key of Object.keys(files))
    if (!Buffer.from(result[key]).equals(files[key])) throw Error('Corrupt entry: ' + key)
  console.log(out, Object.keys(result).length, 'files verified')
}
