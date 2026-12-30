// Shared by the build, the preview pictures and the site check.
import { createHash } from 'node:crypto'
import { existsSync, rmSync } from 'node:fs'
import { setTimeout as pause } from 'node:timers/promises'
import { runnerImport } from 'vite'

export const SITE = 'https://d3la.github.io'
export const PREVIEW_WIDTH = 1200
export const PREVIEW_HEIGHT = 630

export const CHROME = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((path) => path && existsSync(path))

/**
 * Deletes a temporary folder. Chrome's helper programs can still write to it for
 * a moment after Chrome closes, so this tries again. A folder that stays behind
 * is reported and does not change the result of the script.
 */
export async function removeFolder(folder) {
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    try {
      rmSync(folder, { recursive: true, force: true })
      return
    } catch (error) {
      if (attempt === 10) console.error(`Note: could not delete ${folder} (${error.code})`)
      else await pause(300)
    }
  }
}

const options = { configFile: false, logLevel: 'error' }

/** What the drawings show: the healthy `nvidia-smi topo -m` matrix, the five layers and the places of the 3D models. */
export async function loadDrawingData() {
  const load = async (file) => (await runnerImport(`./src/${file}`, options)).module
  const [faults, stack, hall, center, campus, training, room, trip, ...regions] = await Promise.all(
    [
      'data/faults.ts',
      'data/stack.ts',
      'modules/hall3d/layout.ts',
      'modules/center3d/layout.ts',
      'modules/campus3d/layout.ts',
      'modules/train3d/layout.ts',
      'modules/infer3d/layout.ts',
      'modules/infer3d/numbers.ts',
      'modules/region3d/layout.ts',
      'modules/region3d/land.ts',
      'modules/region3d/routes.ts',
    ].map(load),
  )
  return {
    topology: faults.HEALTHY.topology,
    layers: stack.STACK_LAYERS,
    hall,
    center,
    campus,
    training,
    inference: { ...room, ...trip },
    regions: Object.assign({}, ...regions),
  }
}

/** The page list, the browser tab titles and the old-link rules, read from the site's own code. */
export async function loadSite() {
  const [{ module: data }, { module: old }, { module: learn }] = await Promise.all([
    runnerImport('./src/data/pages.ts', options),
    runnerImport('./src/oldLinks.ts', options),
    runnerImport('./src/modules/learn/registry.tsx', options),
  ])
  return { ...data, ...old, ...learn }
}

/** GitHub Pages serves a folder's index.html at an address that ends in a slash. */
export function fullAddress(page) {
  return page.path === '/' ? `${SITE}/` : `${SITE}${page.path}/`
}

/** The words in the picture. A long title leaves no room for the summary. */
export function previewText({ kicker, title, summary }) {
  return { kicker, title, summary: title.length > 40 ? '' : summary }
}

// Raise this after changing how the pictures look, then run `npm run previews`.
// A new name also stops LinkedIn and X from showing the picture they saved before.
const PREVIEW_DESIGN = 4

/** The name changes when the picture changes, so an outdated picture cannot be used. */
export function previewFile(page) {
  const name = page.path === '/' ? 'home' : page.path.slice(1).replaceAll('/', '-')
  const text = JSON.stringify([PREVIEW_DESIGN, previewText(page)])
  return `previews/${name}.${createHash('sha256').update(text).digest('hex').slice(0, 8)}.png`
}
