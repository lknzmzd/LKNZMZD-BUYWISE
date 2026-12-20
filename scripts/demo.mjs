import { copyFile } from 'node:fs/promises'
await copyFile('src/origins.js', 'dist/origins.js')
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import pkg from '../package.json' with { type: 'json' }
await mkdir('release', { recursive: true })
const html = await readFile('dist/index.html', 'utf8')
await writeFile('dist/popup.html', html)
const js = await readFile('dist/app.js', 'utf8')
const css = await readFile('dist/index.css', 'utf8')
const page = html
  .replace(/<script [^>]*src="\.\/app.js"[^>]*><\/script>/, '')
  .replace(/<link [^>]*href="\.\/index.css"[^>]*>/, () => '<style>' + css + '</style>')
  .replace(
    '</body>',
    () => '<script type="module">' + js.replace(/<\/script/gi, '<\\/script') + '</script></body>',
  )
if (/(href|src)="\.\//.test(page) || !page.includes('<style>')) throw Error('Incomplete inline assets')
const licenses = await Promise.all(
  ['react', 'react-dom', 'scheduler', '@fontsource-variable/inter', 'lucide-react'].map(
    async (name) => name + '\n' + (await readFile('node_modules/' + name + '/LICENSE', 'utf8')),
  ),
)
await writeFile('dist/NOTICES.txt', licenses.join('\n\n'))
await writeFile(
  'release/LKNZMZD-BuyWise-' + pkg.version + '-Demo.html',
  page + '\n<!--\n' + licenses.join('\n').replaceAll('--', '- -') + '\n-->',
)
