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
const TIME_LIMIT_MS = 120_000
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
function servePages() {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost')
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
      // checkKit presses the button that loads Python.
      (button) => !button.matches('.scenario-group, .scenario-step, .scenario-choice, .kit-start'),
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

/** Runs inside the page. Loads Python, runs every sample and every change and compares the output. */
async function useKitPage(expected) {
  const problems = []
  let runs = 0
  const find = (selector) => document.querySelector(selector)
  const until = async (test, seconds) => {
    const end = performance.now() + seconds * 1000
    while (!test()) {
      if (performance.now() > end) return false
      await new Promise((done) => setTimeout(done, 20))
    }
    return true
  }
  const button = (words) => [...document.querySelectorAll('main button')].find((item) => item.textContent.trim() === words)
  const firstDifference = (got, wanted) => {
    const lines = wanted.split('\n')
    const row = got.split('\n').findIndex((line, index) => line !== lines[index])
    return `line ${row + 1} is "${got.split('\n')[row]}", expected "${lines[row]}"`
  }
  async function compare(name) {
    const wanted = expected[name]
    if (!wanted) return problems.push(`${name} is not in scripts/kit-expected.json`)
    for (const [view, text] of [['Report', wanted.report], ['JSON for scripts', wanted.json]]) {
      button(view).click()
      if (!(await until(() => find('.kit-report')?.textContent === text, 6))) {
        problems.push(`${name}, ${view}: ${firstDifference(find('.kit-report')?.textContent ?? '', text)}`)
      }
    }
    if (!find('.kit-report + .kit-note').textContent.startsWith(`Exit code ${wanted.code},`)) {
      problems.push(`${name} does not show exit code ${wanted.code}`)
    }
    const width = document.documentElement.clientWidth
    if (document.documentElement.scrollWidth > width) problems.push(`${name}: the page scrolls sideways`)
    runs += 1
  }

  if (!(await until(() => find('.kit-start'), 5))) return { problems: ['there is no button to load Python'], runs }
  find('.kit-start').click()
  await until(() => find('.kit-report') || find('[role="alert"]'), 60)
  if (!find('.kit-report')) {
    return { problems: [`Python did not start. ${find('.kit-start-box')?.textContent ?? ''}`], runs }
  }
  const servers = () => [...document.querySelectorAll('.kit-sample')]
  const ids = Object.keys(expected).filter((name) => !name.includes('/'))
  if (servers().length !== ids.length) problems.push(`${servers().length} servers on the page, expected ${ids.length}`)
  for (const [index, id] of ids.entries()) {
    servers()[index].click()
    await until(() => servers()[index].getAttribute('aria-pressed') === 'true', 2)
    await compare(id)
    const changes = () => [...document.querySelectorAll('.kit-bench section:first-child .toolbar .btn')].slice(0, -1)
    const wanted = Object.keys(expected).filter((name) => name.startsWith(`${id}/`)).length
    if (changes().length !== wanted) problems.push(`${id} has ${changes().length} changes, expected ${wanted}`)
    for (let change = 0; change < changes().length; change += 1) {
      changes()[change].click()
      await compare(`${id}/${change}`)
    }
    button('Undo changes').click()
    await compare(id)
  }

  // A visitor can type anything. An empty file has to give a message.
  const box = find('.kit-file')
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, '')
  box.dispatchEvent(new Event('input', { bubbles: true }))
  button('Report').click()
  if (!(await until(() => find('.kit-verdict')?.textContent.startsWith('NOT READ'), 6))) {
    problems.push('an empty file does not give a message')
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
        expression: `(${useKitPage})(${JSON.stringify(expected)})`,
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
