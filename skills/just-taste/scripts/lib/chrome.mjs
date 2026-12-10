// A small Chrome DevTools Protocol client: launches a headless Chrome with a throwaway profile, opens one page,
// and closes everything (process and profile) on every exit path. Node 22+ (global WebSocket), no dependencies.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CANDIDATES = {
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  ],
  win32: [
    `${process.env['PROGRAMFILES'] ?? 'C:\\Program Files'}\\Google\\Chrome\\Application\\chrome.exe`,
    `${process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)'}\\Microsoft\\Edge\\Application\\msedge.exe`,
    `${process.env['LOCALAPPDATA'] ?? ''}\\Google\\Chrome\\Application\\chrome.exe`,
  ],
  linux: ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'],
}

export function findChrome() {
  const named = process.env.CHROME_PATH ?? process.env.PUPPETEER_EXECUTABLE_PATH
  if (named && existsSync(named)) return named
  for (const candidate of CANDIDATES[process.platform] ?? CANDIDATES.linux) {
    if (candidate.includes('/') || candidate.includes('\\')) {
      if (existsSync(candidate)) return candidate
    } else {
      const found = spawnSync('which', [candidate], { encoding: 'utf8' }).stdout.trim()
      if (found) return found
    }
  }
  throw new Error('No Chrome, Edge, Chromium or Brave found. Install one, or set CHROME_PATH.')
}

export async function launch({ width = 1440, height = 900 } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'just-taste-chrome-'))
  const child = spawn(
    findChrome(),
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--mute-audio',
      '--hide-scrollbars',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--disable-features=Translate,MediaRouter',
      '--force-color-profile=srgb',
      '--autoplay-policy=no-user-gesture-required',
      '--disk-cache-size=16777216',
      `--window-size=${width},${height}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  )

  let closed = false
  const close = () => {
    if (closed) return
    closed = true
    try {
      child.kill('SIGKILL')
    } catch {
      // already gone
    }
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 })
  }
  process.once('exit', close)
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => (close(), process.exit(130)))

  const endpoint = await new Promise((resolve, reject) => {
    let buffer = ''
    const timer = setTimeout(() => reject(new Error('Chrome did not start within 20s')), 20_000)
    child.stderr.on('data', chunk => {
      buffer += chunk
      const match = buffer.match(/DevTools listening on (ws:\/\/\S+)/)
      if (match) {
        clearTimeout(timer)
        resolve(match[1])
      }
    })
    child.once('exit', code => reject(new Error(`Chrome exited early (${code})`)))
  }).catch(error => {
    close()
    throw error
  })

  const socket = new WebSocket(endpoint)
  await new Promise((resolve, reject) => {
    socket.onopen = resolve
    socket.onerror = () => reject(new Error('could not connect to Chrome'))
  })
  let id = 0
  const pending = new Map()
  const listeners = new Set()
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(String(data))
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) reject(new Error(`${message.error.message} ${message.error.data ?? ''}`.trim()))
      else resolve(message.result)
    } else if (message.method) for (const listener of listeners) listener(message)
  }
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const messageId = ++id
      pending.set(messageId, { resolve, reject })
      socket.send(JSON.stringify({ id: messageId, method, params, ...(sessionId ? { sessionId } : {}) }))
    })

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const page = {
    send: (method, params) => send(method, params, sessionId),
    on(method, handler) {
      const listener = message => message.sessionId === sessionId && message.method === method && handler(message.params)
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    once(method, timeoutMs = 30_000) {
      return new Promise(resolve => {
        const timer = setTimeout(() => (off(), resolve(null)), timeoutMs)
        const off = page.on(method, params => (clearTimeout(timer), off(), resolve(params)))
      })
    },
    async evaluate(expression) {
      const { result, exceptionDetails } = await page.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (exceptionDetails) throw new Error(`in page: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`)
      return result.value
    },
  }
  await page.send('Page.enable')
  await page.send('Runtime.enable')
  // A page's alert or confirm would hang the run.
  page.on('Page.javascriptDialogOpening', () => page.send('Page.handleJavaScriptDialog', { accept: false }).catch(() => undefined))

  return {
    page,
    async close() {
      try {
        await send('Browser.close')
      } catch {
        // the socket may already be gone
      }
      socket.close()
      close()
    },
  }
}

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
