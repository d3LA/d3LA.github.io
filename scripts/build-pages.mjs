// Runs after `vite build`. Writes one HTML file per page, so each address
// works on GitHub Pages and has its own preview on LinkedIn and X.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PREVIEW_HEIGHT, PREVIEW_WIDTH, SITE, fullAddress, loadSite, previewFile } from './pages.mjs'

const DIST = 'dist'
const template = readFileSync(join(DIST, 'index.html'), 'utf8')
const { pages, tabTitle } = await loadSite()

const escape = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

/** Replaces exactly one match, so a change to index.html cannot go unnoticed. */
function replaceOnce(html, pattern, text) {
  if (html.match(new RegExp(pattern, 'g'))?.length !== 1) throw new Error(`index.html: expected one ${pattern}`)
  return html.replace(pattern, () => text)
}

const TITLE = /<title>[^<]*<\/title>/
const DESCRIPTION = /<meta\s+name="description"\s+content="[^"]*"\s*\/>/

function htmlFor(page) {
  const title = escape(page.title)
  const summary = escape(page.summary)
  const tags = [
    `<title>${escape(tabTitle(page))}</title>`,
    `<link rel="canonical" href="${fullAddress(page)}" />`,
    `<meta property="og:type" content="${page.path.startsWith('/notes/') ? 'article' : 'website'}" />`,
    `<meta property="og:site_name" content="d3LA" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${summary}" />`,
    `<meta property="og:url" content="${fullAddress(page)}" />`,
    `<meta property="og:image" content="${SITE}/${previewFile(page)}" />`,
    `<meta property="og:image:width" content="${PREVIEW_WIDTH}" />`,
    `<meta property="og:image:height" content="${PREVIEW_HEIGHT}" />`,
    `<meta property="og:image:alt" content="${title}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ]
  const html = replaceOnce(template, TITLE, tags.join('\n    '))
  // The home page keeps the description written in index.html.
  if (page.path === '/') return html
  return replaceOnce(html, DESCRIPTION, `<meta name="description" content="${summary}" />`)
}

const missing = pages.filter((page) => !existsSync(join(DIST, previewFile(page))))
if (missing.length) {
  console.error(`No current preview picture for: ${missing.map((page) => page.path).join(', ')}`)
  console.error('Run `npm run previews` and commit the result.')
  process.exit(1)
}

for (const page of pages) {
  const folder = join(DIST, page.path)
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'index.html'), htmlFor(page))
}

// GitHub Pages shows 404.html for any address without a file.
const notFound = `<title>${escape(tabTitle(undefined))}</title>\n    <meta name="robots" content="noindex" />`
writeFileSync(join(DIST, '404.html'), replaceOnce(template, TITLE, notFound))
console.log(`Wrote ${pages.length} pages and 404.html`)
