import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import { readFile, mkdir, writeFile, cp, mkdtemp, rm, rename, chmod } from 'node:fs/promises'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const read = (path) => readFile(path, 'utf8')

async function compile(minify, inline) {
  const { outputFiles } = await build({
    entryPoints: ['src/main.js'],
    bundle: true,
    minify,
    write: false,
    outdir: 'dist',
    entryNames: '[name]-[hash]',
    target: 'es2020',
    legalComments: 'inline',
    loader: { '.woff2': inline ? 'dataurl' : 'file' },
  })
  const licenses = await Promise.all(
    ['three', '@fontsource/anton', '@fontsource-variable/dm-sans'].map((name) =>
      read('node_modules/' + name + '/LICENSE'),
    ),
  )
  let template = await read('src/shell.html')
  const js = outputFiles.find((file) => file.path.endsWith('.js'))
  const css = outputFiles.find((file) => file.path.endsWith('.css'))
  if (inline) {
    for (const [name, mime] of [
      ['shibuya.webp', 'image/webp'],
      ['icon.svg', 'image/svg+xml'],
    ]) {
      const data = await readFile('public/' + name)
      template = template.replace('./' + name, 'data:' + mime + ';base64,' + data.toString('base64'))
    }
  }
  // Hash exactly what the browser will read between the inline tags.
  const hash = (text) => "'sha256-" + createHash('sha256').update(text).digest('base64') + "'"
  const code = js.text.replace(/<\/script/gi, '<\\/script')
  const script = inline
    ? '<script>' + code + '</script>'
    : '<script defer src="./' + basename(js.path) + '"></script>'
  const policy = [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "connect-src 'none'",
    'script-src ' + (inline ? hash(code) : "'self'"),
    'style-src ' + hash(css.text),
    'font-src ' + (inline ? 'data:' : "'self'"),
    'img-src ' + (inline ? 'data:' : "'self'"),
  ].join('; ')
  const html =
    template
      .replace('<!--csp-->', '<meta http-equiv="Content-Security-Policy" content="' + policy + '" />')
      .replace('<!--css-->', () => '<style>' + css.text + '</style>')
      .replace('<!--js-->', () => script) +
    '\n<!--\n' +
    licenses.join('\n') +
    '\n-->'
  return { html, assets: outputFiles.filter((file) => file !== css) }
}

export async function bundle(minify = true) {
  return (await compile(minify, true)).html
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { html, assets } = await compile(true, false)
  const stage = await mkdtemp('.pages-')
  await cp('public', stage, { recursive: true })
  await chmod(stage, 0o755)
  for (const asset of assets) await writeFile(stage + '/' + basename(asset.path), asset.contents)
  await writeFile(stage + '/index.html', html)
  await mkdir('offline', { recursive: true })
  await writeFile('offline/Oshiya.html', await bundle())
  await rm('dist', { recursive: true, force: true })
  await rename(stage, 'dist')
  console.log('Built dist/ for Pages and offline/Oshiya.html for local play.')
}
