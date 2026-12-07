// Captures inside a Vercel Sandbox (deployments): Functions can't run a browser. One named, persistent sandbox keeps
// Playwright and Chromium installed between captures; each capture writes its own output file.
import type { Capturer } from './index.ts'
import { capturePage, type RawCapture } from './page.ts'

const NAME = 'just-taste-capturer'
const DIR = '/vercel/sandbox/capturer'
const PLAYWRIGHT = '1.65.2'

/** The public internet only: no private, loopback, link-local (cloud metadata) or CGNAT ranges. */
const NETWORK_POLICY = {
  allow: ['*'],
  subnets: { deny: ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '127.0.0.0/8', '169.254.0.0/16', '100.64.0.0/10', '0.0.0.0/8'] },
}

/** Chromium's shared libraries on the sandbox image (Amazon Linux), which `playwright install --with-deps` can't install. */
const CHROMIUM_LIBS = [
  'nss',
  'nspr',
  'atk',
  'at-spi2-atk',
  'cups-libs',
  'libdrm',
  'libxkbcommon',
  'libXcomposite',
  'libXdamage',
  'libXfixes',
  'libXrandr',
  'mesa-libgbm',
  'alsa-lib',
  'pango',
  'cairo',
]

/** The script run in the sandbox: the same `capturePage` the local capturer runs, from its source text. */
export const runnerScript = () => `import { chromium } from 'playwright-core'
import { writeFile } from 'node:fs/promises'
const capturePage = (${capturePage.toString()})
const [url, options, out] = [process.argv[2], JSON.parse(process.argv[3]), process.argv[4]]
const browser = await chromium.launch()
try {
  await writeFile(out, JSON.stringify(await capturePage(browser, url, options)))
} finally {
  await browser.close()
}
`

async function must(done: { exitCode: number; stderr(): Promise<string> }, what: string) {
  if (done.exitCode !== 0) throw new Error(`sandbox: ${what} failed: ${(await done.stderr()).slice(-2_000)}`)
}

export const sandboxCapturer: Capturer = {
  async capture(url, options) {
    const { Sandbox } = await import('@vercel/sandbox')
    const sandbox = await Sandbox.getOrCreate({
      name: NAME,
      image: 'vercel/sandbox/node:24',
      persistent: true,
      timeout: 10 * 60_000,
      resources: { vcpus: 2 },
      networkPolicy: NETWORK_POLICY,
      onCreate: async created => {
        await must(await created.runCommand({ cmd: 'dnf', args: ['install', '-y', ...CHROMIUM_LIBS], sudo: true }), 'installing Chromium libraries')
        await must(await created.runCommand({ cmd: 'mkdir', args: ['-p', DIR] }), 'mkdir')
        await must(await created.runCommand({ cmd: 'npm', args: ['init', '-y'], cwd: DIR }), 'npm init')
        await must(await created.runCommand({ cmd: 'npm', args: ['install', `playwright-core@${PLAYWRIGHT}`], cwd: DIR }), 'installing Playwright')
        await must(await created.runCommand({ cmd: 'npx', args: ['playwright-core', 'install', 'chromium', 'ffmpeg'], cwd: DIR }), 'installing Chromium')
      },
    })
    const out = `${DIR}/out-${crypto.randomUUID()}.json`
    await sandbox.writeFiles([{ path: `${DIR}/run.mjs`, content: runnerScript() }])
    const done = await sandbox.runCommand({ cmd: 'node', args: ['run.mjs', url, JSON.stringify(options), out], cwd: DIR })
    await must(done, `capturing ${url}`)
    const json = await sandbox.fs.readFile(out, 'utf8')
    await sandbox.runCommand({ cmd: 'rm', args: ['-f', out] })
    return JSON.parse(json) as RawCapture
  },
}
