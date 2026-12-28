// Opens the built site in headless Chrome and uses it like a visitor.
// It follows every internal link, clicks every button and answers every field
// scenario at three widths in both themes. Run it with `npm run verify`.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { preview } from 'vite'

const WIDTHS = [360, 768, 1280]
const THEMES = ['light', 'dark']
// Half the processors, so the computer stays usable.
const AT_ONCE = Math.max(2, Math.floor(availableParallelism() / 2))
const TIME_LIMIT_MS = 120_000

const CHROME = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((path) => path && existsSync(path))

/** Runs inside the page. Returns what it did and every problem it found. */
async function usePage() {
  const problems = []
  const count = { buttons: 0, answers: 0, scenarios: 0 }
  const settle = () => new Promise((done) => setTimeout(done, 15))
  const main = document.querySelector('main')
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

  checkWidth('on load')
  const steps = () => [...main.querySelectorAll('.scenario-step')]
  for (let index = 0; index < steps().length; index += 1) {
    steps()[index].click()
    await settle()
    const title = main.querySelector('.field-scenario h3').textContent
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
    count.scenarios += 1
  }

  const buttons = () =>
    [...main.querySelectorAll('button:not(:disabled)')].filter(
      (button) => !button.matches('.learn-nav button, .scenario-step, .scenario-choice'),
    )
  for (let index = 0; index < Math.min(buttons().length, 200); index += 1) {
    const button = buttons()[index]
    const name = (button.getAttribute('aria-label') ?? button.textContent).trim().slice(0, 40)
    button.click()
    await settle()
    count.buttons += 1
    checkWidth(`after "${name}"`)
  }

  const links = [...document.querySelectorAll('a[href^="#/"]')].map((link) => link.getAttribute('href'))
  for (let index = 0; index < main.querySelectorAll('.learn-nav button').length; index += 1) {
    main.querySelectorAll('.learn-nav button')[index].click()
    await settle()
    links.push(location.hash)
  }
  return { problems, count, links }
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

async function visitAll(browser, site, width, theme) {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true })
  const send = (method, params) => browser.send(method, params, sessionId)
  const problems = []
  const total = { pages: 0, buttons: 0, answers: 0, scenarios: 0 }
  let page = '#/'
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
    // A new query string forces a full load. A changed hash alone would not.
    await send('Page.navigate', { url: `${site}?verify=${total.pages}${page}` })
    await ready
    const run = await send('Runtime.evaluate', {
      expression: `(async () => {
        await document.fonts.ready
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
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 4180 } })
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
  const site = server.resolvedUrls.local[0]
  const views = THEMES.flatMap((theme) => WIDTHS.map((width) => ({ width, theme })))
  const results = []
  async function worker() {
    while (views.length) {
      const { width, theme } = views.shift()
      results.push(await visitAll(browser, site, width, theme))
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, worker))
  browser.close()

  const problems = [...new Set(results.flatMap((result) => result.problems))]
  const sum = (name) => results.reduce((all, result) => all + result.total[name], 0)
  const { total, seen } = results[0]
  failed = problems.length > 0 || total.scenarios === 0
  if (total.scenarios === 0) console.error('FAIL  no field scenarios were found')
  for (const problem of problems) console.error(`FAIL  ${problem}`)
  console.log(`Pages: ${[...seen].join('  ')}`)
  console.log(
    `${failed ? 'FAIL' : 'PASS'}  ${total.pages} pages and ${total.scenarios} scenarios in ${results.length} views, ` +
      `${sum('buttons')} button clicks and ${sum('answers')} answers, ${Math.round((Date.now() - started) / 1000)} s`,
  )
} catch (error) {
  console.error(`FAIL  ${error.message}`)
} finally {
  clearTimeout(limit)
  const closed = new Promise((resolve) => {
    chrome.once('exit', resolve)
  })
  if (chrome.exitCode === null && chrome.kill()) await closed
  await server.close()
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
process.exit(failed ? 1 : 0)
