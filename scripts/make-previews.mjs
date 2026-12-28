// Draws the picture that LinkedIn and X show for each page. Run it with
// `npm run previews` after a page is added or its title changes.
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { CHROME, PREVIEW_HEIGHT, PREVIEW_WIDTH, SITE, loadSite, previewFile, previewText } from './pages.mjs'

const run = promisify(execFile)
const FOLDER = 'public/previews'

function font(family, name, weight) {
  const file = `node_modules/@fontsource/${name}/files/${name}-latin-${weight}-normal.woff2`
  const data = readFileSync(file).toString('base64')
  return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${data})}`
}

const FONTS = [
  font('Plex Sans', 'ibm-plex-sans', 400),
  font('Plex Sans', 'ibm-plex-sans', 700),
  font('Plex Mono', 'ibm-plex-mono', 500),
].join('')

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')

/** Sixteen lanes, eight of them closed: the picture from the first video. */
function lanes() {
  let shapes = ''
  for (let lane = 0; lane < 16; lane += 1) {
    const x = 6 + lane * 17
    const open = lane < 8
    for (let y = -40 + ((lane * 37) % 60); y < PREVIEW_HEIGHT; y += 74) {
      shapes += open
        ? `<rect x="${x}" y="${y}" width="9" height="42" rx="4" fill="#5eead4"/>`
        : `<rect x="${x + 0.5}" y="${y + 0.5}" width="8" height="41" rx="4" fill="none" stroke="#e09f3e" stroke-opacity=".55"/>`
    }
  }
  return `<svg width="284" height="${PREVIEW_HEIGHT}">${shapes}</svg>`
}

function html(page) {
  const { kicker, title, summary } = previewText(page)
  const size = title.length > 70 ? 54 : title.length > 40 ? 66 : title.length > 20 ? 72 : 84
  return `<!doctype html><meta charset="utf-8"><style>${FONTS}
*{box-sizing:border-box;margin:0}
body{width:${PREVIEW_WIDTH}px;height:${PREVIEW_HEIGHT}px;overflow:hidden;background:#131311;color:#f2ede4;font-family:'Plex Sans',sans-serif;display:grid;grid-template-columns:1fr 284px}
main{padding:64px 56px 60px 72px;display:flex;flex-direction:column}
.kicker{font:500 30px 'Plex Mono',monospace;color:#e09f3e}
h1{font-size:${size}px;font-weight:700;line-height:1.12;letter-spacing:-.015em;margin-top:26px;text-wrap:balance}
.summary{font:400 34px/1.35 'Plex Sans',sans-serif;color:#b5aea1;margin-top:26px;text-wrap:pretty}
.address{margin-top:auto;font:500 26px 'Plex Mono',monospace;color:#b5aea1}
.address b{font-weight:500;color:#5eead4}
</style><main><p class="kicker">${escape(kicker)}</p><h1>${escape(title).replace(' · ', '<br>')}</h1><p class="summary">${escape(summary)}</p><p class="address"><b>d3LA</b> · ${SITE.replace('https://', '')}</p></main>${lanes()}`
}

if (!CHROME) {
  console.error('FAIL  Chrome was not found. Set CHROME_PATH to its program file.')
  process.exit(2)
}

const { pages } = await loadSite()
mkdirSync(FOLDER, { recursive: true })
const wanted = new Set(pages.map((page) => previewFile(page).replace('previews/', '')))
for (const file of readdirSync(FOLDER)) {
  if (file.endsWith('.png') && !wanted.has(file)) rmSync(join(FOLDER, file))
}

const temp = mkdtempSync(join(tmpdir(), 'previews-'))
let drawn = 0
for (const page of pages) {
  const target = resolve('public', previewFile(page))
  if (existsSync(target) && !process.argv.includes('--all')) continue
  const source = join(temp, `${drawn}.html`)
  writeFileSync(source, html(page))
  await run(CHROME, [
    '--headless',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--user-data-dir=${join(temp, 'profile')}`,
    `--window-size=${PREVIEW_WIDTH},${PREVIEW_HEIGHT}`,
    `--screenshot=${target}`,
    `file://${source}`,
  ])
  drawn += 1
}
rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
console.log(`Drew ${drawn} pictures, ${pages.length} in total`)
