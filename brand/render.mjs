/**
 * Renders the raster brand assets into public/ from their vector sources,
 * using a local Chrome or Chromium through the DevTools protocol (no extra
 * dependencies). Run it after changing an icon or the share image:
 *
 *   pnpm brand
 *
 * Writes:
 *   favicon.ico            16, 32 and 48 px, from public/favicon.svg
 *   apple-touch-icon.png   180 px, from public/icon-maskable.svg (iOS rounds the corners)
 *   icon-192.png, icon-512.png                  from public/icon.svg
 *   icon-maskable-192.png, icon-maskable-512.png from public/icon-maskable.svg
 *   og-image.png           1200 x 630, from brand/og.html
 *
 * With `--screenshots <url>` it also captures the running app (start
 * `pnpm dev` first and pass its URL) as screenshot-wide.png and
 * screenshot-narrow.png (1600 x 900 and 390 x 844), the install screenshots
 * in the manifest; keep their sizes in vite.config.ts in step.
 *
 * Chrome is found at the usual macOS and Linux paths, or set CHROME to its
 * executable.
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pub = (name) => join(root, 'public', name)

const CHROMES = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean)

const chromePath = CHROMES.find((path) => existsSync(path))
if (!chromePath) {
  console.error('Chrome not found. Set CHROME to the path of a Chrome or Chromium executable.')
  process.exit(1)
}

/* ---------------------------------------------------------------------------
 * A minimal DevTools protocol client
 * ------------------------------------------------------------------------ */

const profile = mkdtempSync(join(tmpdir(), 'sonitor-brand-'))
const chrome = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--hide-scrollbars',
  '--remote-debugging-port=0',
  // Lets the share image page load the font from node_modules over file://.
  '--allow-file-access-from-files',
  `--user-data-dir=${profile}`,
  'about:blank',
])

const browserUrl = await new Promise((resolveUrl, reject) => {
  let output = ''
  chrome.stderr.on('data', (chunk) => {
    output += chunk
    const match = /DevTools listening on (ws:\/\/\S+)/.exec(output)
    if (match) resolveUrl(match[1])
  })
  chrome.on('exit', () => reject(new Error(`Chrome exited early:\n${output}`)))
})

const port = new URL(browserUrl).port
const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
const socket = new WebSocket(pages.find((page) => page.type === 'page').webSocketDebuggerUrl)
await new Promise((ready) => socket.addEventListener('open', ready))

let nextId = 0
const pending = new Map()
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data)
  if (message.id && pending.has(message.id)) {
    const { resolveCall, rejectCall } = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) rejectCall(new Error(message.error.message))
    else resolveCall(message.result)
  }
})
const send = (method, params = {}) =>
  new Promise((resolveCall, rejectCall) => {
    const id = ++nextId
    pending.set(id, { resolveCall, rejectCall })
    socket.send(JSON.stringify({ id, method, params }))
  })
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

await send('Page.enable')
await send('Runtime.enable')

async function evaluate(expression) {
  const { result } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  return result.value
}

/** Loads a URL and waits until `ready` (a JS expression) is true. */
async function load(url, ready = 'document.readyState === "complete"') {
  await send('Page.navigate', { url })
  for (let tries = 0; tries < 100; tries++) {
    await sleep(100)
    if (await evaluate(ready).catch(() => false)) return
  }
  throw new Error(`Timed out loading ${url}`)
}

async function capture(width, height, scale = 1) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false })
  const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale: 1 } })
  return Buffer.from(data, 'base64')
}

/* ---------------------------------------------------------------------------
 * Icons
 * ------------------------------------------------------------------------ */

/** Renders an SVG file square at `size` pixels. */
async function renderSvg(file, size) {
  const svg = readFileSync(pub(file), 'utf8')
  const page = `<!doctype html><html><body style="margin:0;background:#0f0e0d">
    <img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="${size}" height="${size}" style="display:block">
  </body></html>`
  await load(`data:text/html;base64,${Buffer.from(page).toString('base64')}`, 'document.images[0]?.complete')
  return capture(size, size)
}

/** An .ico holding PNG images (supported by every current browser and Windows since Vista). */
function ico(images) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2) // icon
  header.writeUInt16LE(images.length, 4)
  const entries = []
  let offset = 6 + 16 * images.length
  for (const { size, png } of images) {
    const entry = Buffer.alloc(16)
    entry.writeUInt8(size >= 256 ? 0 : size, 0)
    entry.writeUInt8(size >= 256 ? 0 : size, 1)
    entry.writeUInt16LE(1, 4) // colour planes
    entry.writeUInt16LE(32, 6) // bits per pixel
    entry.writeUInt32LE(png.length, 8)
    entry.writeUInt32LE(offset, 12)
    offset += png.length
    entries.push(entry)
  }
  return Buffer.concat([header, ...entries, ...images.map((image) => image.png)])
}

function write(name, data) {
  writeFileSync(pub(name), data)
  console.log(`  ${name}  ${(data.length / 1024).toFixed(1)} KB`)
}

try {
  console.log('Icons')
  const favicons = []
  for (const size of [16, 32, 48]) favicons.push({ size, png: await renderSvg('favicon.svg', size) })
  write('favicon.ico', ico(favicons))
  write('apple-touch-icon.png', await renderSvg('icon-maskable.svg', 180))
  write('icon-192.png', await renderSvg('icon.svg', 192))
  write('icon-512.png', await renderSvg('icon.svg', 512))
  write('icon-maskable-192.png', await renderSvg('icon-maskable.svg', 192))
  write('icon-maskable-512.png', await renderSvg('icon-maskable.svg', 512))

  console.log('Share image')
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false })
  await load(pathToFileURL(join(root, 'brand', 'og.html')).href, 'document.body?.dataset.ready === "true"')
  write('og-image.png', await capture(1200, 630))

  const flag = process.argv.indexOf('--screenshots')
  if (flag >= 0) {
    const url = process.argv[flag + 1]
    if (!url) throw new Error('--screenshots needs the URL of the running app, such as http://localhost:5173')
    console.log('Screenshots')
    // A lived-in state: a scale, a marked chord, a few tools open.
    const setup = `(async () => {
      localStorage.setItem('sonitor.settings', JSON.stringify(SETTINGS))
      return true
    })()`
    const stage = async (settings, width, height) => {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 })
      await load(url)
      await evaluate(setup.replace('SETTINGS', JSON.stringify(settings)))
      await load(url)
      await sleep(1200)
      await evaluate(`(async () => {
        const { session } = await import('/src/state/session.ts')
        const { toScale, toChord } = await import('/src/theory/index.ts')
        session.set({ scale: toScale('C major'), chord: toChord('Am7') })
        return true
      })()`)
      await sleep(600)
      return capture(width, height)
    }
    write(
      'screenshot-wide.png',
      await stage({ rack: ['circle', 'progression', 'scale'], chordDockOpen: false }, 1600, 900),
    )
    write(
      'screenshot-narrow.png',
      await stage({ rack: ['scale', 'circle'], chordDockOpen: false, instrumentView: 'piano' }, 390, 844),
    )
  }
} finally {
  socket.close()
  chrome.kill()
  await sleep(300)
  rmSync(profile, { recursive: true, force: true })
}
