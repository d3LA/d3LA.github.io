// Draws the picture that LinkedIn and X show for each page. Run it with
// `npm run previews` after a page is added or its title changes. The words and
// layers in the drawings come from the site's own data.
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { CHROME, PREVIEW_HEIGHT, PREVIEW_WIDTH, SITE, loadDrawingData, loadSite, previewFile, previewText, removeFolder } from './pages.mjs'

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
  font('Plex Mono', 'ibm-plex-mono', 700),
].join('')

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')

const TEAL = '#5eead4'
const AMBER = '#e09f3e'
const TEXT = '#f2ede4'
const MUTED = '#b5aea1'
const LINE = '#4a463c'
const PANEL = '#1e1d1a'

// Each drawing fills a box 412 wide and 630 high. LinkedIn can show the whole
// picture as small as 128 px wide, so shapes stay large and words stay short.
// A LinkedIn draft also trims 40 px off the left and right, so nothing goes
// closer than 80 px to a side.
const text = (x, y, size, color, words, extra = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" fill="${color}" text-anchor="middle" ${extra}>${escape(words)}</text>`

function question() {
  const choice = (y, words) =>
    `<rect x="30" y="${y}" width="370" height="96" rx="22" fill="${PANEL}" stroke="${LINE}" stroke-width="4"/>` +
    text(215, y + 65, 48, TEXT, words)
  return text(215, 218, 210, AMBER, '?') + choice(268, 'Drain') + choice(380, 'Watch') + choice(492, 'Ignore')
}

function matrix({ topology }) {
  const [header, ...lines] = topology.trimEnd().split('\n')
  const columns = header.trim().split(/\s+/)
  const label = (gpu, nic) => {
    const cells = lines.find((line) => line.startsWith(gpu)).trim().split(/\s+/)
    return cells[columns.indexOf(nic) + 1]
  }
  const mono = `font-family="Plex Mono"`
  let shapes = ''
  for (const [row, gpu] of ['GPU2', 'GPU3', 'GPU4'].entries()) {
    for (const [column, nic] of ['NIC2', 'NIC3', 'NIC4'].entries()) {
      const words = label(gpu, nic)
      const good = words === 'PIX'
      const x = 10 + column * 138
      const y = 114 + row * 138
      shapes +=
        `<rect x="${x}" y="${y}" width="126" height="126" rx="18" fill="${good ? TEAL : PANEL}"/>` +
        text(x + 63, y + 77, 42, good ? '#131311' : MUTED, words, mono)
    }
  }
  return shapes
}

function clock() {
  return (
    text(215, 172, 46, MUTED, 'GPU clock') +
    `<path d="M20 230V520H410" fill="none" stroke="${LINE}" stroke-width="8" stroke-linecap="round"/>` +
    `<path d="M44 280H206" fill="none" stroke="${TEAL}" stroke-width="22" stroke-linecap="round"/>` +
    `<path d="M206 280L248 456H404" fill="none" stroke="${AMBER}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>`
  )
}

function terminal() {
  const mono = `font-family="Plex Mono"`
  return (
    `<rect x="10" y="120" width="402" height="390" rx="24" fill="${PANEL}" stroke="${LINE}" stroke-width="4"/>` +
    text(211, 200, 42, MUTED, '$ gpu-triage', mono) +
    text(211, 345, 128, AMBER, 'FAIL', mono) +
    text(211, 450, 46, TEXT, 'Drain this node')
  )
}

function layers({ layers: list }) {
  return [...list]
    .reverse()
    .map((layer, index) => {
      const y = 82 + index * 95
      const [fill, color] = index === 0 ? [TEAL, '#131311'] : index === list.length - 1 ? [AMBER, '#131311'] : [PANEL, TEXT]
      return (
        `<rect x="10" y="${y}" width="402" height="82" rx="18" fill="${fill}"/>` +
        text(211, y + 55, 40, color, `${layer.id} ${layer.shortName}`)
      )
    })
    .join('')
}

// Front of the rack: compute trays above and below the switch trays.
function rack() {
  const block = (y, rows, fill, words) => {
    let shapes = ''
    for (let row = 0; row < rows; row += 1) {
      shapes += `<rect x="64" y="${y + row * 17}" width="294" height="13" rx="3" fill="${fill}"/>`
    }
    const middle = y + (rows * 17 - 4) / 2
    return `${shapes}<rect x="84" y="${middle - 33}" width="254" height="66" rx="12" fill="#131311"/>${text(211, middle + 16, 46, fill, words)}`
  }
  return (
    `<rect x="40" y="44" width="342" height="542" rx="18" fill="${PANEL}" stroke="${LINE}" stroke-width="8"/>` +
    block(76, 10, '#9dba6a', '40 GPUs') +
    block(250, 9, TEAL, 'NVLink') +
    block(407, 8, '#9dba6a', '32 GPUs')
  )
}

// The hall from above, in the colors of the floor plan: three pods of two rows, GPU racks in the middle.
function hall({ hall: { PLACES, ROWS, GPU_RACKS, GPUS_PER_RACK } }) {
  const pods = ROWS / 2
  const gpus = ((GPU_RACKS / pods) * GPUS_PER_RACK).toLocaleString('en-US')
  const top = (row) => 71 + Math.floor((row - 1) / 2) * 171 + ((row - 1) % 2) * 106
  const fills = { gpu: '#9dba6a', support: TEAL, empty: LINE }
  const racks = PLACES.map(({ kind, row, x }) => {
    const width = kind === 'support' ? 18 : 12
    return `<rect x="${211 + x * 2.45 - width / 2}" y="${top(row)}" width="${width}" height="40" rx="3" fill="${fills[kind]}"/>`
  })
  const names = Array.from({ length: pods }, (_, pod) => text(211, top(pod * 2 + 1) + 89, 46, '#9dba6a', `${gpus} GPUs`))
  return (
    `<rect x="40" y="44" width="342" height="542" rx="18" fill="${PANEL}" stroke="${LINE}" stroke-width="8"/>` +
    racks.join('') +
    names.join('')
  )
}

// The building from above: four halls of 24 units around the network in the middle.
function center({ center: { UNITS, GPUS, GPUS_PER_HALL, unitPlace, hallPlace, hallOf } }) {
  // The drawing is higher than wide, so the halls are stretched from north to south.
  const at = (x, z) => [211 + x * 0.86, 262 + z * 1.62]
  const units = Array.from({ length: UNITS }, (_, i) => {
    const { x, z } = unitPlace(i + 1)
    const [px, py] = at(x, hallPlace(hallOf(i + 1)).z + (z - hallPlace(hallOf(i + 1)).z) * 2.6)
    return `<rect x="${px - 3}" y="${py - 32}" width="6" height="64" rx="2" fill="#9dba6a"/>`
  })
  return (
    `<rect x="40" y="70" width="342" height="384" rx="18" fill="${PANEL}" stroke="${LINE}" stroke-width="8"/>` +
    `<rect x="186" y="92" width="50" height="340" rx="8" fill="${TEAL}"/>` +
    units.join('') +
    text(211, 530, 72, TEXT, GPUS.toLocaleString('en-US')) +
    text(211, 580, 40, MUTED, `GPUs, ${GPUS_PER_HALL.toLocaleString('en-US')} per hall`.split(',')[0])
  )
}

// One rack, the hall around it and the site around the hall.
function campus({ campus: { ALL_SITES, CAMPUS_GPUS, hubZ, sitePlace } }) {
  const at = (x, z) => [211 + x * 0.19, 236 + z * 0.21]
  const hubs = [1, 2].map((n) => at(0, hubZ(n)))
  const sites = ALL_SITES.map((n) => {
    const [x, y] = at(sitePlace(n).x, sitePlace(n).z)
    const ways = hubs.map(([hx, hy]) => `<path d="M${x} ${y}L${hx} ${hy}" stroke="${TEAL}" stroke-width="9"/>`)
    return [ways.join(''), `<rect x="${x - 64}" y="${y - 70}" width="128" height="140" rx="14" fill="#9dba6a"/>`]
  })
  return (
    `<rect x="24" y="34" width="374" height="404" rx="18" fill="${PANEL}" stroke="${LINE}" stroke-width="8"/>` +
    sites.map(([ways]) => ways).join('') +
    sites.map(([, box]) => box).join('') +
    hubs.map(([x, y]) => `<rect x="${x - 21}" y="${y - 27}" width="42" height="54" rx="8" fill="${TEAL}"/>`).join('') +
    text(211, 526, 78, TEXT, CAMPUS_GPUS.toLocaleString('en-US')) +
    text(211, 580, 40, MUTED, `GPUs, ${ALL_SITES.length} data centers`)
  )
}

// The country from above with its four campuses and the long fiber routes between them.
function regions({ regions: { ALL_CAMPUSES, ALL_GPUS, LONG_ROUTES, campusPlace, coastAt, stretchPath } }) {
  // The drawing is higher than wide, so the land is stretched from north to south.
  const at = (x, z) => [211 + x * 0.186, 236 + z * 0.34].map(Math.round)
  const line = (points) => points.map(([x, z], i) => `${i ? 'L' : 'M'}${at(x, z).join(' ')}`).join('')
  const coast = Array.from({ length: 120 }, (_, i) => {
    const angle = (i / 60) * Math.PI
    return [Math.cos(angle) * coastAt(angle), Math.sin(angle) * coastAt(angle)]
  })
  const ways = LONG_ROUTES.flatMap(({ stretches }) => stretches).map((n) => line(stretchPath(n).map(([x, , z]) => [x, z])))
  const campuses = ALL_CAMPUSES.map((n) => at(campusPlace(n).x, campusPlace(n).z))
  return (
    `<path d="${line(coast)}Z" fill="${PANEL}" stroke="${LINE}" stroke-width="8" stroke-linejoin="round"/>` +
    ways.map((d) => `<path d="${d}" fill="none" stroke="${TEAL}" stroke-width="9" stroke-linejoin="round"/>`).join('') +
    campuses.map(([x, y]) => `<rect x="${x - 32}" y="${y - 32}" width="64" height="64" rx="10" fill="#9dba6a"/>`).join('') +
    text(211, 526, 72, TEXT, ALL_GPUS.toLocaleString('en-US')) +
    text(211, 580, 40, MUTED, `GPUs, ${ALL_CAMPUSES.length} campuses`)
  )
}

// Every small block is one copy of the model. The bright one is the copy that the page follows.
function training({ training: { ALL_COPIES, ALL_GPUS, COPIES, HERO } }) {
  const block = (n) => {
    const [column, row] = [(n - 1) % 8, Math.floor((n - 1) / 8)]
    return `<rect x="${11 + column * 51}" y="${20 + row * 26}" width="43" height="18" rx="4" fill="${n === HERO ? AMBER : '#9dba6a'}"/>`
  }
  return (
    ALL_COPIES.map(block).join('') +
    text(211, 520, 72, TEXT, ALL_GPUS.toLocaleString('en-US')) +
    text(211, 576, 40, MUTED, `GPUs, ${COPIES} copies`)
  )
}

// The question goes down to the GPUs and the answer comes back up on another way.
function inference({ inference: { GPUS, WAYS } }) {
  const arrow = (x, y, color, side) => `<path d="M${x - 24} ${y}h48l-24 ${side * 36}Z" fill="${color}"/>`
  const gpu = (i) => `<rect x="${61 + (i % 4) * 78}" y="${478 + Math.floor(i / 4) * 64}" width="66" height="52" rx="8" fill="#9dba6a"/>`
  return (
    `<path d="M150 116H42V398" fill="none" stroke="${AMBER}" stroke-width="12" stroke-linejoin="round"/>` +
    arrow(42, 398, AMBER, 1) +
    `<path d="M380 446V116H312" fill="none" stroke="${TEAL}" stroke-width="12" stroke-linejoin="round"/>` +
    `<path d="M312 92v48l-36 -24Z" fill="${TEAL}"/>` +
    `<rect x="150" y="20" width="122" height="192" rx="22" fill="${PANEL}" stroke="${TEXT}" stroke-width="8"/>` +
    text(211, 150, 100, AMBER, '?') +
    text(211, 316, 84, TEXT, WAYS[1].km.toLocaleString('en-US')) +
    text(211, 370, 40, MUTED, 'km of fiber') +
    `<rect x="24" y="446" width="374" height="168" rx="18" fill="${PANEL}" stroke="${LINE}" stroke-width="8"/>` +
    Array.from({ length: GPUS }, (_, i) => gpu(i)).join('')
  )
}

function sizes({ hall, center: site, campus: { CAMPUS_GPUS } }) {
  const number = (value) => value.toLocaleString('en-US')
  return (
    `<rect x="10" y="14" width="402" height="602" rx="28" fill="#131311" stroke="${AMBER}" stroke-width="8"/>` +
    text(211, 92, 62, AMBER, number(CAMPUS_GPUS)) +
    `<rect x="42" y="120" width="338" height="466" rx="24" fill="${PANEL}" stroke="${LINE}" stroke-width="8"/>` +
    text(211, 196, 58, TEXT, number(site.GPUS)) +
    `<rect x="80" y="226" width="262" height="328" rx="20" fill="#131311" stroke="${TEAL}" stroke-width="8"/>` +
    text(211, 300, 58, TEAL, number(hall.GPU_RACKS * hall.GPUS_PER_RACK)) +
    `<rect x="136" y="332" width="150" height="190" rx="16" fill="#9dba6a"/>` +
    text(211, 452, 76, '#131311', number(hall.GPUS_PER_RACK))
  )
}

// A page that is not listed gets larger text and no drawing.
const DRAWINGS = {
  '/try': terminal,
  '/learn/topo': matrix,
  '/learn/throttle': clock,
  '/learn/scenarios': question,
  '/stack': layers,
  '/systems/gb200-nvl72': rack,
  '/systems/gb200-data-hall': hall,
  '/systems/ai-data-center': center,
  '/systems/ai-campus': campus,
  '/systems/ai-regions': regions,
  '/systems/ai-training': training,
  '/systems/ai-inference': inference,
  '/systems': sizes,
  '/notes/reading-nvidia-smi-topo-m': matrix,
  '/notes/thermal-slowdown-vs-power-cap-vs-pwr-brk': clock,
}

// Shrinks a long title until the address at the bottom fits.
const FIT = `document.fonts.ready.then(() => {
  const address = document.querySelector('.address')
  const title = document.querySelector('h1')
  let size = parseFloat(getComputedStyle(title).fontSize)
  while (size > 30 && (address.getBoundingClientRect().bottom > ${PREVIEW_HEIGHT - 50} || title.scrollWidth > title.clientWidth)) {
    size -= 2
    title.style.fontSize = size + 'px'
  }
})`

function html(page, data) {
  const { kicker, title, summary } = previewText(page)
  const draw = DRAWINGS[page.path]
  const long = title.length > 40
  const size = draw ? (title.length > 70 ? 52 : long ? 62 : title.length > 20 ? 66 : 80) : title.length > 20 ? 104 : 150
  return `<!doctype html><meta charset="utf-8"><style>${FONTS}
*{box-sizing:border-box;margin:0}
body{width:${PREVIEW_WIDTH}px;height:${PREVIEW_HEIGHT}px;overflow:hidden;background:#131311;color:${TEXT};font-family:'Plex Sans',sans-serif;display:flex}
main{flex:1;min-width:0;padding:60px ${draw ? 24 : 88}px 56px 88px;display:flex;flex-direction:column}
.kicker{font:500 34px 'Plex Mono',monospace;color:${AMBER}}
h1{font-size:${size}px;font-weight:700;line-height:1.1;letter-spacing:-.015em;margin-top:24px;${title.length > 20 ? 'text-wrap:balance' : 'white-space:nowrap'}}
.address{padding-top:24px}
.summary{font:400 ${draw ? 34 : 44}px/1.32 'Plex Sans',sans-serif;color:${MUTED};margin-top:24px;text-wrap:pretty}
.address{margin-top:auto;font:500 30px 'Plex Mono',monospace;color:${MUTED}}
.address b{font-weight:500;color:${TEAL}}
svg{flex:none;font-family:'Plex Sans'}
</style><main><p class="kicker">${escape(kicker)}</p><h1>${escape(title).replace(' · ', '<br>')}</h1><p class="summary">${escape(summary)}</p><p class="address"><b>d3LA</b> · ${SITE.replace('https://', '')}</p></main>${
    draw ? `<svg width="500" height="${PREVIEW_HEIGHT}">${draw(data)}</svg>` : ''
  }<script>${FIT}</script>`
}

if (!CHROME) {
  console.error('FAIL  Chrome was not found. Set CHROME_PATH to its program file.')
  process.exit(2)
}

const [{ pages }, data] = await Promise.all([loadSite(), loadDrawingData()])
mkdirSync(FOLDER, { recursive: true })
const wanted = new Set(pages.map((page) => previewFile(page).replace('previews/', '')))
for (const file of readdirSync(FOLDER)) {
  if (file.endsWith('.png') && !wanted.has(file)) rmSync(join(FOLDER, file))
}

const temp = mkdtempSync(join(tmpdir(), 'previews-'))
let drawn = 0
for (const page of pages) {
  const target = resolve('public', previewFile(page))
  if (existsSync(target)) continue
  const source = join(temp, `${drawn}.html`)
  writeFileSync(source, html(page, data))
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
await removeFolder(temp)
console.log(`Drew ${drawn} pictures, ${pages.length} in total`)
