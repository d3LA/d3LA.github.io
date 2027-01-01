// Opens the built site in headless Chrome and uses it like a visitor.
// It follows every internal link, clicks every button and answers every field
// scenario at three widths in both themes. It also checks that old `#` links
// still work, that LinkedIn and X can read a preview for every page and that the
// kit prints the same in the browser as it does with normal Python.
// Run it with `npm run verify`.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { availableParallelism, tmpdir } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'
import { CHROME, PREVIEW_HEIGHT, PREVIEW_WIDTH, SITE, fullAddress, loadSite, removeFolder } from './pages.mjs'

const WIDTHS = [360, 768, 1280]
const THEMES = ['light', 'dark']
// Half the processors, so the computer stays usable.
const AT_ONCE = Math.max(2, Math.floor(availableParallelism() / 2))
// Only stops a run that hangs. A normal run takes less than two minutes.
const TIME_LIMIT_MS = 180_000
const DIST = resolve('dist')
const TYPES = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.mjs': 'text/javascript',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.zip': 'application/zip',
}

/** Answers like GitHub Pages: no app fallback, a slash for folders and 404.html for the rest. */
/** The page check asks this address to break or repair the download of Python. */
const KIT_SWITCH = '/verify-kit-'

function servePages() {
  let kitWorks = true
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost')
    if (pathname.startsWith(KIT_SWITCH)) {
      kitWorks = pathname.endsWith('on')
      return response.end()
    }
    if (!kitWorks && pathname.startsWith('/pyodide/')) {
      response.writeHead(503)
      return response.end()
    }
    const file = join(DIST, pathname)
    const send = (status, path) => {
      response.writeHead(status, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' })
      response.end(readFileSync(path))
    }
    if (file !== DIST && !file.startsWith(DIST + sep)) return send(404, join(DIST, '404.html'))
    if (extname(file) && existsSync(file)) return send(200, file)
    if (!existsSync(join(file, 'index.html'))) return send(404, join(DIST, '404.html'))
    if (pathname.endsWith('/')) return send(200, join(file, 'index.html'))
    response.writeHead(301, { location: `${pathname}/` })
    response.end()
  })
  return new Promise((done) => {
    server.listen(0, '127.0.0.1', () => done(server))
  })
}

/** Reads each page's file the way LinkedIn and X do, without running any script. */
function checkPreviews(pages) {
  const problems = []
  const titles = new Set()
  for (const page of pages) {
    const report = (text) => problems.push(`preview of ${page.path}: ${text}`)
    const file = join(DIST, page.path, 'index.html')
    if (!existsSync(file)) {
      report('the page has no HTML file')
      continue
    }
    const html = readFileSync(file, 'utf8')
    const read = (name) => {
      const found = [...html.matchAll(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`, 'g'))]
      if (found.length !== 1 || !found[0][1]) report(`expected one ${name}, found ${found.length}`)
      return found[0]?.[1] ?? ''
    }
    const title = read('og:title')
    if (titles.has(title)) report(`another page has the same title, "${title}"`)
    titles.add(title)
    read('og:description')
    if (read('twitter:card') !== 'summary_large_image') report('X would show a small picture')
    if (read('og:url') !== fullAddress(page)) report('og:url is not the address of this page')
    if (!html.includes(`<link rel="canonical" href="${fullAddress(page)}" />`)) report('the canonical link is wrong')
    const image = read('og:image')
    const picture = join(DIST, image.replace(SITE, ''))
    if (!image.startsWith(`${SITE}/`) || !existsSync(picture)) {
      report(`the picture ${image} does not exist`)
      continue
    }
    const bytes = readFileSync(picture)
    const size = `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`
    if (bytes.toString('latin1', 1, 4) !== 'PNG' || size !== `${PREVIEW_WIDTH}x${PREVIEW_HEIGHT}`) {
      report(`the picture is ${size}, expected ${PREVIEW_WIDTH}x${PREVIEW_HEIGHT}`)
    }
  }
  return problems
}

/** Runs inside the page. The page draws after its load event and some parts load later, so wait for both. */
async function untilDrawn() {
  const drawn = () => document.querySelector('main :is(h1, h2)') && !document.querySelector('[data-loading]')
  for (let turn = 0; turn < 200 && !drawn(); turn += 1) await new Promise((done) => setTimeout(done, 15))
  await document.fonts.ready
}

/** Runs inside the page. Returns what it did and every problem it found. */
async function usePage() {
  const problems = []
  const count = { buttons: 0, answers: 0, scenarios: 0, jumps: 0 }
  const settle = () => new Promise((done) => setTimeout(done, 15))
  const main = document.querySelector('main')
  if (document.querySelector('[data-loading]')) return { problems: ['part of the page did not load'], count, links: [] }
  if (!main?.querySelector('h1, h2')) return { problems: ['the page has no heading'], count, links: [] }

  if (/not found/i.test(main.querySelector('h1')?.textContent)) {
    return { problems: ['a link leads to a page that does not exist'], count, links: [] }
  }

  function checkWidth(when) {
    const width = document.documentElement.clientWidth
    if (document.documentElement.scrollWidth > width) problems.push(`the page scrolls sideways ${when}`)
    for (const element of main.querySelectorAll('*')) {
      const box = element.getBoundingClientRect()
      if (box.width === 0 || box.right <= width + 1) continue
      let parent = element.parentElement
      while (parent && getComputedStyle(parent).overflowX === 'visible') parent = parent.parentElement
      if (parent && main.contains(parent)) continue
      const text = element.textContent.trim().slice(0, 30)
      problems.push(`<${element.localName}> "${text}" runs off the page ${when}`)
      break
    }
  }

  // A button can hide a link, so this reads the links on load and after every button.
  const links = new Set()
  const readLinks = () => {
    for (const link of document.querySelectorAll('a[href^="/"]')) links.add(link.getAttribute('href'))
  }

  checkWidth('on load')
  readLinks()
  const groups = () => [...main.querySelectorAll('.scenario-group')]
  const steps = () => [...main.querySelectorAll('.scenario-step')]
  const titles = new Set()
  const promised = Number.parseInt(main.querySelector('.scenario-row ~ [role="status"]')?.textContent, 10)
  const open = async (button) => {
    button.click()
    await settle()
  }
  async function answerScenario() {
    const title = main.querySelector('.field-scenario h3').textContent
    titles.add(title)
    const choices = () => [...main.querySelectorAll('.scenario-choice')]
    let right = 0
    for (let pick = 0; pick < choices().length; pick += 1) {
      choices()[pick].click()
      await settle()
      count.answers += 1
      const answer = main.querySelector('.scenario-answer')
      if (!answer) problems.push(`"${title}" shows nothing for answer ${pick + 1}`)
      if (answer?.textContent.startsWith('Right.')) right += 1
      checkWidth(`in "${title}", answer ${pick + 1}`)
    }
    if (right !== 1) problems.push(`"${title}" has ${right} right answers, expected 1`)
    for (const proof of main.querySelectorAll('.scenario-proof li')) {
      if (proof.querySelector('.is-documented') && !proof.querySelector('a[href^="https://"]')) {
        problems.push(`"${title}" has a documented claim with no source link`)
      }
    }
  }
  for (let group = 0; group < groups().length; group += 1) {
    await open(groups()[group])
    checkWidth(`in group ${group + 1}`)
    if (!steps().length) problems.push(`"${groups()[group].textContent}" has no scenarios`)
    for (let step = 0; step < steps().length; step += 1) {
      await open(steps()[step])
      await answerScenario()
    }
  }
  count.scenarios = titles.size
  if (groups().length && titles.size !== promised) {
    problems.push(`the groups show ${titles.size} scenarios and the page says ${promised}`)
  }

  const buttons = () =>
    [...main.querySelectorAll('button:not(:disabled)')].filter(
      // checkKit presses the buttons that load Python.
      (button) => !button.matches('.scenario-group, .scenario-step, .scenario-choice, .needs-kit'),
    )
  for (let index = 0; index < Math.min(buttons().length, 200); index += 1) {
    const button = buttons()[index]
    const name = (button.getAttribute('aria-label') ?? button.textContent).trim().slice(0, 40)
    button.click()
    await settle()
    count.buttons += 1
    checkWidth(`after "${name}"`)
    readLinks()
  }

  const heading = main.querySelector('h1')?.textContent
  for (const link of main.querySelectorAll('a[href^="#"]')) {
    link.click()
    await settle()
    const target = document.getElementById(link.hash.slice(1))
    if (!target || main.querySelector('h1')?.textContent !== heading) {
      problems.push(`the link to ${link.hash} does not stay on the page`)
      break
    }
    const { top } = target.getBoundingClientRect()
    if (top < 0 || top > innerHeight) problems.push(`the link to ${link.hash} does not scroll to it`)
    count.jumps += 1
  }

  readLinks()
  return { problems, count, links: [...links] }
}

function connect(url) {
  const socket = new WebSocket(url)
  const waiting = new Map()
  const listeners = new Map()
  let lastId = 0
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    if (!message.id) return listeners.get(message.sessionId)?.(message)
    const { resolve, reject } = waiting.get(message.id)
    waiting.delete(message.id)
    if (message.error) reject(new Error(message.error.message))
    else resolve(message.result)
  })
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      lastId += 1
      waiting.set(lastId, { resolve, reject })
      socket.send(JSON.stringify({ id: lastId, method, params, sessionId }))
    })
  return new Promise((resolve, reject) => {
    socket.addEventListener('open', () => resolve({ send, listeners, close: () => socket.close() }))
    socket.addEventListener('error', () => reject(new Error('could not connect to Chrome')))
  })
}

/** Opens every kind of old link in a new tab and checks where it ends up. */
async function checkMoves(browser, site, moves) {
  const problems = []
  async function open(from) {
    const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true })
    const loaded = new Promise((done) => {
      browser.listeners.set(sessionId, ({ method }) => method === 'Page.loadEventFired' && done())
    })
    await browser.send('Page.enable', {}, sessionId)
    await browser.send('Page.navigate', { url: site + from }, sessionId)
    await loaded
    const { result } = await browser.send(
      'Runtime.evaluate',
      {
        expression: `(${untilDrawn})().then(() => new Promise((done) => setTimeout(() => done({
          address: location.pathname.replace(/(.)\\/$/, '$1') + location.search + location.hash,
          title: document.title,
          heading: document.querySelector('main h1')?.textContent,
        }), 60)))`,
        awaitPromise: true,
        returnByValue: true,
      },
      sessionId,
    )
    await browser.send('Target.closeTarget', { targetId })
    return result.value
  }
  for (const { from, to, title } of moves) {
    const end = await open(from)
    if (end.address !== to) problems.push(`${from} ends at ${end.address}, expected ${to}`)
    if (end.title !== title) problems.push(`${from} has the tab title "${end.title}", expected "${title}"`)
    if (!end.heading) problems.push(`${from} shows a page with no heading`)
  }
  return problems
}

/** Runs inside the page. Clicks each footnote link, then goes back like a reader. */
async function readFootnotes() {
  const problems = []
  let trips = 0
  // The site saves and restores the position when the browser draws, so wait for two pictures too.
  // A fixed time alone would fail on a busy computer.
  const drawn = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  const pause = async (time) => {
    await new Promise((done) => setTimeout(done, time))
    await drawn()
  }
  const goBack = async () => {
    const back = new Promise((done) => addEventListener('popstate', done, { once: true }))
    history.back()
    await back
  }
  const path = location.pathname.replace(/(.)\/$/, '$1')
  const links = () => [...document.querySelectorAll('main a[href^="#"]')]
  if (document.hidden) return { problems: ['the tab is hidden, so scrolling cannot be checked'], trips }
  for (const how of ['directly', 'from the site']) {
    if (how === 'from the site' && links().length) {
      document.querySelector('header a[href="/notes"]').click()
      await pause(60)
      document.querySelector(`main a[href="${path}"]`).click()
      await pause(60)
    }
    for (let index = 0; index < links().length; index += 1) {
      const link = links()[index]
      link.scrollIntoView({ block: 'center' })
      await pause(60)
      const reading = scrollY
      link.click()
      await pause(60)
      await goBack()
      await pause(100)
      if (Math.abs(scrollY - reading) > 2) {
        problems.push(
          `Back from footnote link ${index + 1}, page opened ${how}, ` +
            `lands at ${Math.round(scrollY)} px. The reader was at ${Math.round(reading)} px`,
        )
      }
      trips += 1
    }
  }
  return { problems, trips }
}

/** One tab at a time, because Chrome sends no scroll events to a hidden tab. */
async function checkReading(browser, site, pages) {
  const problems = []
  let trips = 0
  for (const { path } of pages.filter((page) => page.path.startsWith('/notes/'))) {
    const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true })
    const loaded = new Promise((done) => {
      browser.listeners.set(sessionId, ({ method }) => method === 'Page.loadEventFired' && done())
    })
    await browser.send('Page.enable', {}, sessionId)
    await browser.send('Page.navigate', { url: site + path }, sessionId)
    await loaded
    const { result, exceptionDetails } = await browser.send(
      'Runtime.evaluate',
      { expression: `(${untilDrawn})().then(${readFootnotes})`, awaitPromise: true, returnByValue: true },
      sessionId,
    )
    await browser.send('Target.closeTarget', { targetId })
    if (exceptionDetails) problems.push(`${path}: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`)
    else {
      problems.push(...result.value.problems.map((problem) => `${path}: ${problem}`))
      trips += result.value.trips
    }
  }
  if (!trips) problems.push('no footnote links were found in the notes')
  return { problems, trips }
}

/** What the page has to say above the drawing for every problem and every one-press change. */
const KIT_TITLES = {
  'too-hot': 'GPU 3 is too hot, so it slowed itself down',
  'too-hot/0': 'The kit could not read this text',
  'lost-card': 'The network card next to GPU 3 has disappeared',
  'lost-card/0': 'The GPUs cannot reach the network card next to GPU 3',
  'lost-link': 'GPU 3 lost a link to the other GPUs',
  'lost-link/0': 'Check the links of GPU 3',
  'lost-link/1': 'Check the links of GPU 3',
  'lost-link/2': 'Check the links of GPU 3',
  'bad-memory': 'The memory of GPU 5 is failing',
  'bad-memory/0': 'GPU 0 is too hot, so it slowed itself down',
  'power-brake': 'The power system told every GPU to brake',
  'power-brake/0': 'GPU 3 is slow and does not say why',
  'power-brake/1': 'GPU 3 is slow and does not say why',
  'power-limit': 'A power limit is holding every GPU back',
  healthy: 'No fault found',
  'healthy/0': 'Keep an eye on GPU 0',
  'healthy/1': 'GPU 0 is too hot, so it slowed itself down',
  'healthy/2': 'The memory of GPU 0 is failing',
}

const NOT_READ = 'The kit could not read this text'

/** Logs a visitor can paste: a sample, changes in its text and what the page has to say. */
const PASTED = [
  { sample: 'Too hot', title: 'One GPU is too hot, so it slowed itself down' },
  { sample: 'Lost link', title: 'GPU 3 lost a link to the other GPUs' },
  { sample: 'Bad memory', title: 'The memory of GPU 5 is failing' },
  { sample: 'Healthy', title: 'No fault found' },
  { sample: 'Lost link', edits: [{ find: 'Link 2: 26.562 GB/s', replace: 'Link 2: <inactive>' }], title: '8 GPUs lost links to each other' },
  {
    sample: 'Healthy',
    edits: ['GPU3', 'NIC3'].map((row) => ({
      after: `\n${row}`,
      find: 'NODE    NODE    NODE    PIX ',
      replace: 'NODE    NODE    NODE    NODE',
    })),
    title: 'GPU 3 and its network card are too far apart',
  },
  { text: 'hello', title: NOT_READ },
]

/** Runs inside the page. Uses every problem, every change and the paste box and compares what the kit prints. */
async function useKitPage(expected, titles, pasted, notRead) {
  const problems = []
  let runs = 0
  const find = (selector) => document.querySelector(selector)
  const all = (selector) => [...document.querySelectorAll(selector)]
  const until = async (test, seconds) => {
    const end = performance.now() + seconds * 1000
    while (!test()) {
      if (performance.now() > end) return false
      await new Promise((done) => setTimeout(done, 20))
    }
    return true
  }
  const button = (words) => all('main button').find((item) => item.textContent.trim() === words)
  const title = () => find('.ff-status h2')?.textContent
  // Python starts at the first press, so the first answer can take a while.
  const answered = () => until(() => !find('.ff-stale') && !button('Read this log')?.closest('.ff-read').querySelector('progress'), 60)
  const fill = (box, text) => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, text)
    box.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const firstDifference = (got, wanted) => {
    const lines = wanted.split('\n')
    const row = got.split('\n').findIndex((line, index) => line !== lines[index])
    return `line ${row + 1} is "${got.split('\n')[row]}", expected "${lines[row]}"`
  }
  async function compare(name, step = name) {
    const wanted = expected[name]
    if (!wanted) return problems.push(`${name} is not in scripts/kit-expected.json`)
    if (!(await answered())) return problems.push(`${step}: the kit gives no answer. ${find('.ff-read').textContent}`)
    for (const [view, text] of [['JSON for scripts', wanted.json], ['Report', wanted.report]]) {
      button(view).click()
      if (!(await until(() => find('.kit-report')?.textContent === text, 6))) {
        problems.push(`${step}, ${view}: ${firstDifference(find('.kit-report')?.textContent ?? '', text)}`)
      }
    }
    if (!find('.kit-report + .kit-note').textContent.startsWith(`Exit code ${wanted.code}.`)) {
      problems.push(`${step} does not show exit code ${wanted.code}`)
    }
    if (title() !== titles[name]) problems.push(`${step} says "${title()}", expected "${titles[name]}"`)
    const width = document.documentElement.clientWidth
    if (document.documentElement.scrollWidth > width) problems.push(`${step}: the page scrolls sideways`)
    runs += 1
  }

  if (!(await until(() => find('.ff-map'), 5))) return { problems: ['there is no drawing'], runs }
  const ids = Object.keys(titles).filter((name) => !name.includes('/'))
  const choices = () => all('#ff-problem option, .ff-picks button')
  if (choices().length !== ids.length) problems.push(`${choices().length} problems on the page, expected ${ids.length}`)
  const mapTop = () => Math.round(find('.ff-map').getBoundingClientRect().top + scrollY)
  const start = mapTop()
  for (const [index, id] of ids.entries()) {
    const list = find('#ff-problem')
    if (list) {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(list, id)
      list.dispatchEvent(new Event('change', { bubbles: true }))
    } else choices()[index].click()
    await until(() => title() === titles[id], 2)
    if (mapTop() !== start) problems.push(`${id}: the drawing moved ${mapTop() - start} px`)
    await compare(id)

    // The answer above came with the page. An empty line at the end makes Python read the same log here.
    const box = find('.kit-file')
    fill(box, `${box.value}\n`)
    if (!(await until(() => find('.ff-stale'), 2))) problems.push(`${id}: the page does not say that the log changed`)
    // The kit can answer in less time than one look takes, so the page writes down every change.
    let locked = false
    const lock = new MutationObserver(() => {
      locked ||= box.readOnly
    })
    lock.observe(box, { attributes: true, attributeFilter: ['readonly'] })
    button('Read this log').click()
    await compare(id, `${id} read in the browser`)
    lock.disconnect()
    if (!locked) problems.push(`${id}: the log can change while the kit reads it`)

    // A visitor can type anything. An empty log has to give a message and no good news.
    fill(box, '')
    button('Read this log').click()
    await answered()
    if (!find('.kit-verdict')?.textContent.startsWith('NOT READ') || title() !== notRead) {
      problems.push(`${id}: an empty log says "${title()}", expected "${notRead}"`)
    }
    button('Undo changes').click()
    await compare(id, `${id} after an empty log`)

    const changes = () => all('.ff-changes .btn').slice(0, -1)
    const wanted = Object.keys(expected).filter((name) => name.startsWith(`${id}/`)).length
    if (changes().length !== wanted) problems.push(`${id} has ${changes().length} changes, expected ${wanted}`)
    for (let change = 0; change < changes().length; change += 1) {
      // A visitor has the button on the screen, and the page has to keep it there.
      changes()[change].scrollIntoView({ block: 'center', behavior: 'instant' })
      const top = changes()[change].getBoundingClientRect().top
      changes()[change].click()
      await until(() => changes()[change].classList.contains('is-on'), 2)
      await compare(`${id}/${change}`)
      const moved = Math.round(changes()[change].getBoundingClientRect().top - top)
      if (Math.abs(moved) > 2) problems.push(`${id}/${change}: the button moved ${moved} px`)
    }
    button('Undo changes').click()
    await compare(id, `${id} after Undo`)
  }

  button('Paste a log').click()
  await until(() => find('#ff-log'), 2)
  for (const { sample, edits = [], text, title: wanted } of pasted) {
    const name = sample ? `${sample}${edits.length ? ' with changes' : ''}` : text
    const box = find('#ff-log')
    if (sample) button(sample).click()
    else fill(box, text)
    await until(() => box.value.trim(), 2)
    for (const { after, find: old, replace } of edits) {
      const at = after ? box.value.indexOf(after) : 0
      const rest = box.value.slice(at)
      if (at < 0 || !rest.includes(old)) problems.push(`pasting ${name}: the sample has no "${old}"`)
      fill(box, box.value.slice(0, at) + (after ? rest.replace(old, replace) : rest.replaceAll(old, replace)))
    }
    await until(() => !button('Read this log').disabled, 2)
    button('Read this log').click()
    if (!(await until(() => title() === wanted, 20))) problems.push(`pasting ${name} says "${title()}", expected "${wanted}"`)
    const more = all('.ff-side .ff-tabs .btn').length
    if (more) problems.push(`pasting ${name} shows ${more} problems, expected 1`)
    // An empty box in between, so the next answer cannot be the old one.
    fill(box, ' ')
    await until(() => title() !== wanted, 2)
    runs += 1
  }
  return { problems, runs }
}

/** Uses the kit page at phone and laptop width and lists every server it contacts. */
async function checkKit(browser, site) {
  const expected = JSON.parse(readFileSync('scripts/kit-expected.json', 'utf8')).runs
  const problems = []
  let runs = 0
  await Promise.all(
    [360, 1280].map(async (width) => {
      const report = (text) => problems.push(`/try at ${width} px: ${text}`)
      const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' })
      const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true })
      const send = (method, params) => browser.send(method, params, sessionId)
      const loaded = new Promise((done) => {
        const listen = ({ method, params, sessionId: from }) => {
          if (method === 'Page.loadEventFired') done()
          if (method === 'Network.requestWillBeSent') {
            const { url } = params.request
            if (/^(https?|wss?):/.test(url) && !url.startsWith(site)) report(`contacts another server: ${url}`)
          }
          if (method === 'Runtime.exceptionThrown') report(`script error: ${params.exceptionDetails.text}`)
          if (method === 'Target.attachedToTarget') {
            // Python runs in a worker, so its requests are listed separately.
            browser.listeners.set(params.sessionId, listen)
            browser.send('Network.enable', {}, params.sessionId).catch(() => {})
            browser.send('Runtime.runIfWaitingForDebugger', {}, params.sessionId).catch(() => {})
          }
          return from
        }
        browser.listeners.set(sessionId, listen)
      })
      await Promise.all(['Page.enable', 'Runtime.enable', 'Network.enable'].map((method) => send(method)))
      await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true })
      await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false })
      await send('Page.navigate', { url: `${site}/try/` })
      await loaded
      const { result, exceptionDetails } = await send('Runtime.evaluate', {
        expression: `(${useKitPage})(${[expected, KIT_TITLES, PASTED, NOT_READ].map((item) => JSON.stringify(item)).join()})`,
        awaitPromise: true,
        returnByValue: true,
      })
      if (exceptionDetails) report(exceptionDetails.exception?.description ?? exceptionDetails.text)
      else {
        for (const problem of result.value.problems) report(problem)
        runs += result.value.runs
      }
      await browser.send('Target.closeTarget', { targetId })
    }),
  )
  return { problems, runs }
}

/** Runs inside the page. Python does not load the first time, and it has to work at the next press. */
async function retryKit(setKit) {
  const until = async (test) => {
    for (let tries = 0; tries < 1500; tries += 1) {
      if (test()) return true
      await new Promise((done) => setTimeout(done, 20))
    }
    return false
  }
  const read = () => document.querySelector('.ff-read .btn')
  await until(() => document.querySelector('.ff-changes .btn'))
  await fetch(setKit('off'))
  document.querySelector('.ff-changes .btn').click()
  const told = await until(() => document.querySelector('.ff-read [role="alert"]') && !read().disabled)
  await fetch(setKit('on'))
  if (!told) return ['the page does not say that the kit did not load']
  read().click()
  return (await until(() => document.querySelector('.kit-verdict') && !document.querySelector('.ff-stale')))
    ? []
    : ['the kit does not load after a second press']
}

/** Breaks the download of Python once. Runs alone, because the server is the same for every page. */
async function checkKitRetry(browser, site) {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true })
  const loaded = new Promise((done) => {
    browser.listeners.set(sessionId, ({ method }) => method === 'Page.loadEventFired' && done())
  })
  await browser.send('Page.enable', {}, sessionId)
  await browser.send('Page.navigate', { url: `${site}/try/` }, sessionId)
  await loaded
  const { result, exceptionDetails } = await browser.send(
    'Runtime.evaluate',
    { expression: `(${retryKit})((state) => '${KIT_SWITCH}' + state)`, awaitPromise: true, returnByValue: true },
    sessionId,
  )
  await browser.send('Target.closeTarget', { targetId })
  const problems = exceptionDetails ? [exceptionDetails.exception?.description ?? exceptionDetails.text] : result.value
  return problems.map((problem) => `/try: ${problem}`)
}

async function visitAll(browser, site, width, theme) {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true })
  const send = (method, params) => browser.send(method, params, sessionId)
  const problems = []
  const total = { pages: 0, buttons: 0, answers: 0, scenarios: 0, jumps: 0 }
  let page = '/'
  let loaded = () => {}
  const report = (text) => problems.push(`${width} px, ${theme}, ${page}: ${text}`)

  browser.listeners.set(sessionId, ({ method, params }) => {
    if (method === 'Page.loadEventFired') loaded()
    if (method === 'Runtime.exceptionThrown') {
      const { exception, text } = params.exceptionDetails
      report(`script error: ${(exception?.description ?? text).split('\n')[0]}`)
    }
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      report(`console error: ${params.args.map((arg) => arg.value ?? arg.description).join(' ').slice(0, 200)}`)
    }
    if (method === 'Log.entryAdded' && params.entry.level === 'error') {
      report(`browser error: ${params.entry.text} ${params.entry.url ?? ''}`)
    }
  })

  await Promise.all(['Page.enable', 'Runtime.enable', 'Log.enable'].map((method) => send(method)))
  await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false })
  // Dark also runs with reduced motion, so both motion settings get used.
  await send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: theme },
      { name: 'prefers-reduced-motion', value: theme === 'dark' ? 'reduce' : 'no-preference' },
    ],
  })

  const queue = [page]
  const seen = new Set(queue)
  const linkedFrom = new Map()
  while (queue.length) {
    page = queue.shift()
    const ready = new Promise((resolve) => {
      loaded = resolve
    })
    await send('Page.navigate', { url: site + page })
    await ready
    const run = await send('Runtime.evaluate', {
      expression: `(async () => {
        await (${untilDrawn})()
        if (document.documentElement.dataset.theme !== '${theme}') {
          return { problems: ['the ${theme} theme did not load'], count: {}, links: [] }
        }
        return (${usePage})()
      })()`,
      awaitPromise: true,
      returnByValue: true,
    })
    if (run.exceptionDetails) {
      report(`the check stopped: ${run.exceptionDetails.exception?.description ?? run.exceptionDetails.text}`)
      continue
    }
    const { problems: found, count, links } = run.result.value
    for (const problem of found) {
      report(linkedFrom.has(page) ? `${problem} (linked from ${linkedFrom.get(page)})` : problem)
    }
    total.pages += 1
    for (const [name, value] of Object.entries(count)) total[name] += value
    for (const link of links) {
      if (extname(link)) {
        // A file such as the resume opens outside the app, so only check that it is there.
        if (!existsSync(join(DIST, link))) report(`the link to ${link} leads to no file`)
        continue
      }
      if (seen.has(link)) continue
      seen.add(link)
      linkedFrom.set(link, page)
      queue.push(link)
    }
  }
  await browser.send('Target.closeTarget', { targetId })
  return { problems, total, seen }
}

if (!CHROME) {
  console.error('FAIL  Chrome was not found. Set CHROME_PATH to its program file.')
  process.exit(2)
}

const started = Date.now()
const profile = mkdtempSync(join(tmpdir(), 'verify-site-'))
const { pages, tabTitle, learnModules } = await loadSite()
const server = await servePages()
const chrome = spawn(CHROME, [
  '--headless=new',
  '--remote-debugging-port=0',
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  'about:blank',
])

let failed = true
const limit = setTimeout(() => {
  console.error(`FAIL  no result after ${TIME_LIMIT_MS / 1000} seconds`)
  chrome.kill()
  process.exit(1)
}, TIME_LIMIT_MS)

try {
  const address = await new Promise((resolve, reject) => {
    let output = ''
    chrome.stderr.on('data', (chunk) => {
      output += chunk
      const found = output.match(/DevTools listening on (ws:\S+)/)
      if (found) resolve(found[1])
    })
    chrome.on('exit', () => reject(new Error(`Chrome closed early: ${output.slice(-300)}`)))
  })
  const browser = await connect(address)
  const site = `http://127.0.0.1:${server.address().port}`
  const views = THEMES.flatMap((theme) => WIDTHS.map((width) => ({ width, theme })))
  const results = []
  async function worker() {
    while (views.length) {
      const { width, theme } = views.shift()
      results.push(await visitAll(browser, site, width, theme))
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, worker))

  const missing = '/this-page-does-not-exist'
  const moves = [
    ...pages.map((page) => ({ from: page.path, to: page.path, title: tabTitle(page) })),
    ...pages.map((page) => ({ from: `/#${page.path}`, to: page.path, title: tabTitle(page) })),
    ...learnModules.map((mod) => {
      const page = pages.find(({ path }) => path === `/learn/${mod.slug}`)
      return { from: `/#/learn?module=${mod.id}`, to: page.path, title: tabTitle(page) }
    }),
    { from: missing, to: missing, title: tabTitle(undefined) },
    { from: `/#${missing}`, to: missing, title: tabTitle(undefined) },
  ]
  const problems = [...new Set(results.flatMap((result) => result.problems))]
  const reading = await checkReading(browser, site, pages)
  const kit = await checkKit(browser, site)
  kit.problems.push(...(await checkKitRetry(browser, site)))
  problems.push(...checkPreviews(pages), ...(await checkMoves(browser, site, moves)), ...reading.problems, ...kit.problems)
  browser.close()
  const sum = (name) => results.reduce((all, result) => all + result.total[name], 0)
  const { total, seen } = results[0]
  for (const { path } of pages) if (!seen.has(path)) problems.push(`no link on the site leads to ${path}`)
  for (const path of seen) if (!pages.some((page) => page.path === path)) problems.push(`${path} is not in src/data/pages.ts`)
  failed = problems.length > 0 || total.scenarios === 0
  if (total.scenarios === 0) console.error('FAIL  no field scenarios were found')
  for (const problem of problems) console.error(`FAIL  ${problem}`)
  console.log(`Pages: ${[...seen].join('  ')}`)
  console.log(
    `${failed ? 'FAIL' : 'PASS'}  ${total.pages} pages and ${total.scenarios} scenarios in ${results.length} views, ` +
      `${sum('buttons')} button clicks, ${sum('answers')} answers, ${sum('jumps')} footnote links, ${reading.trips} trips back, ` +
      `${kit.runs} kit runs, ${moves.length} addresses and ${pages.length} previews, ${Math.round((Date.now() - started) / 1000)} s`,
  )
} catch (error) {
  console.error(`FAIL  ${error.message}`)
} finally {
  clearTimeout(limit)
  const closed = new Promise((resolve) => {
    chrome.once('exit', resolve)
  })
  if (chrome.exitCode === null && chrome.kill()) await closed
  server.close()
  await removeFolder(profile)
}
process.exit(failed ? 1 : 0)
