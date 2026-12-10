#!/usr/bin/env node
// Measures a page in a real browser at 1440, 768 and 390 px: scrolls it like a visitor, checks reading, hierarchy
// and the devices generated pages lean on, and saves screenshots. Lifts what direction.json earns with evidence.
//
//   node check.mjs <url | path/to/index.html> [--json] [--out .just-taste/check] [--direction .just-taste/direction.json]
//                  [--widths 1440,768,390] [--cookie name=value]…
//
// Exit code 1 when any FAIL is left. Node 22+, an installed Chrome, Edge, Chromium or Brave; installs nothing.
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { launch, sleep } from './lib/chrome.mjs'
import { measurePage, measureScreen } from './lib/probe.mjs'
import { findings, LIFTABLE } from './lib/rules.mjs'

const args = process.argv.slice(2)
const flag = name => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : undefined
}
const target = args.find((arg, i) => !arg.startsWith('--') && !args[i - 1]?.startsWith('--'))
if (!target) {
  console.error('usage: node check.mjs <url | path/to/index.html> [--json] [--out dir] [--direction file] [--widths 1440,768,390] [--cookie name=value]…')
  process.exit(2)
}
const json = args.includes('--json')
const out = resolve(flag('out') ?? '.just-taste/check')
const directionPath = resolve(flag('direction') ?? '.just-taste/direction.json')
const widths = (flag('widths') ?? '1440,768,390').split(',').map(Number)
// Cookies to send with the page (repeatable), to measure a signed-in page: --cookie session=abc
const cookies = args.flatMap((arg, i) => (arg === '--cookie' && args[i + 1]?.includes('=') ? [args[i + 1]] : []))
const HEIGHTS = { 1440: 900, 768: 1024, 390: 844 }

const direction = existsSync(directionPath) ? JSON.parse(readFileSync(directionPath, 'utf8')) : {}
const allowed = new Map((direction.allow ?? []).filter(a => LIFTABLE.has(a.rule)).map(a => [a.rule, a]))
const refused = (direction.allow ?? []).filter(a => !LIFTABLE.has(a.rule)).map(a => a.rule)
const unevidenced = (direction.allow ?? []).filter(a => LIFTABLE.has(a.rule) && !a.evidence).map(a => a.rule)
for (const rule of unevidenced) allowed.delete(rule)

// Local files are served over http (never file://), so fonts, modules and fetches behave as deployed.
let server
let url = target
if (!/^https?:\/\//.test(target)) {
  const file = resolve(target)
  if (!existsSync(file)) {
    console.error(`no such file: ${file}`)
    process.exit(2)
  }
  const root = statSync(file).isDirectory() ? file : dirname(file)
  const entry = statSync(file).isDirectory() ? 'index.html' : file.slice(root.length + 1)
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp4': 'video/mp4', '.webm': 'video/webm' }
  server = createServer((req, res) => {
    const path = resolve(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)))
    const inside = path === root || path.startsWith(root + sep)
    const real = inside && existsSync(path) && statSync(path).isDirectory() ? join(path, 'index.html') : path
    if (!inside || !existsSync(real)) return void res.writeHead(404).end()
    const type = types[extname(real).toLowerCase()] ?? 'application/octet-stream'
    res.writeHead(200, { 'content-type': /^(text\/|application\/json|image\/svg)/.test(type) ? `${type}; charset=utf-8` : type })
    createReadStream(real).pipe(res)
  })
  await new Promise(done => server.listen(0, '127.0.0.1', done))
  url = `http://127.0.0.1:${server.address().port}/${entry}`
}

mkdirSync(out, { recursive: true })
const browser = await launch()
const { page } = browser
const results = []
for (const cookie of cookies) {
  const at = cookie.indexOf('=')
  await page.send('Network.setCookie', { name: cookie.slice(0, at), value: cookie.slice(at + 1), url })
}
try {
  for (const width of widths) {
    const height = HEIGHTS[width] ?? Math.round(width * 0.625)
    const mobile = width < 600
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile })
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: mobile })
    const errors = []
    const offError = page.on('Runtime.exceptionThrown', ({ exceptionDetails }) => errors.push(exceptionDetails.exception?.description?.split('\n')[0] ?? exceptionDetails.text))
    const loaded = page.once('Page.loadEventFired', 30_000)
    await page.send('Page.navigate', { url })
    await loaded
    await page.evaluate('document.fonts.ready.then(() => true)')
    await sleep(1_400)
    const fold = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 78 })
    writeFileSync(join(out, `${width}-first.jpg`), Buffer.from(fold.data, 'base64'))

    // Scroll like a visitor (real wheel events, so smooth-scroll libraries and lazy content react), one screen at
    // a time, measuring each screen.
    const covered = new Set()
    let emptyScreens = 0
    for (let screen = 0; screen < 14; screen++) {
      const measured = await page.evaluate(`(${measureScreen.toString()})()`)
      for (const text of measured.covered) covered.add(text)
      if (measured.fill < 15) emptyScreens++
      const before = await page.evaluate('scrollY')
      for (let step = 0; step < Math.ceil(height / 240); step++) {
        await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: width / 2, y: height / 2, deltaX: 0, deltaY: 240 })
        await sleep(40)
      }
      await sleep(500)
      if ((await page.evaluate('scrollY')) <= before + 2) break
    }
    await page.evaluate('scrollTo(0, 0)')
    await sleep(800)

    const metrics = await page.evaluate(`(${measurePage.toString()})()`)
    metrics.covered = [...covered]
    metrics.emptyScreens = emptyScreens
    metrics.consoleErrors = errors
    offError()

    const fullHeight = Math.min(metrics.height, 16_000)
    const full = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 70, captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: fullHeight, scale: 1 } })
    writeFileSync(join(out, `${width}-full.jpg`), Buffer.from(full.data, 'base64'))
    results.push({ width, metrics, findings: findings(metrics, { minPictures: direction.minPictures ?? 4 }) })
  }
} finally {
  await browser.close()
  server?.close()
}

// One line per rule, across widths; the worst level wins. Lifted rules are listed, not counted.
const merged = new Map()
for (const { width, findings: list } of results)
  for (const finding of list) {
    const seen = merged.get(finding.id)
    if (!seen) merged.set(finding.id, { ...finding, widths: [width] })
    else {
      seen.widths.push(width)
      if (finding.level === 'FAIL' && seen.level !== 'FAIL') Object.assign(seen, { level: 'FAIL', detail: finding.detail })
    }
  }
const lifted = [...merged.values()].filter(f => allowed.has(f.id))
const open = [...merged.values()].filter(f => !allowed.has(f.id)).sort((a, b) => (a.level === b.level ? 0 : a.level === 'FAIL' ? -1 : 1))
const fails = open.filter(f => f.level === 'FAIL').length
const warns = open.length - fails

const report = {
  url: target,
  measured: results.map(({ width, metrics: m }) => ({
    width,
    height: m.height,
    bodySize: m.bodySize,
    leading: m.leading,
    lineLength: m.lineLength,
    largestFirst: `${m.largestFirst}px (${m.largestFirstVw}vw)`,
    families: m.families,
    sizeSteps: m.sizeSteps,
    pictures: m.pictures,
    centred: `${m.centredShare}%`,
  })),
  findings: open,
  lifted: lifted.map(f => ({ id: f.id, evidence: allowed.get(f.id).evidence, why: allowed.get(f.id).why })),
  refused,
  unevidenced,
  screenshots: results.flatMap(({ width }) => [join(out, `${width}-first.jpg`), join(out, `${width}-full.jpg`)]),
  result: { fail: fails, warn: warns },
}
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2))

if (json) console.log(JSON.stringify(report, null, 2))
else {
  console.log(`MEASURED ${target}`)
  for (const m of report.measured)
    console.log(
      `  ${String(m.width).padEnd(5)} body ${m.bodySize ?? '–'}px/${m.leading ?? '–'} · ${m.lineLength ?? '–'} ch · largest ${m.largestFirst} · ${m.sizeSteps} sizes · ${m.pictures} pictures · centred ${m.centred} · ${m.families.join(', ')}`,
    )
  console.log('')
  for (const f of open) console.log(`${f.level.padEnd(4)} ${f.id} [${f.widths.join(', ')}]: ${f.detail}\n     → ${f.fix}`)
  for (const f of report.lifted) console.log(`LIFT ${f.id}: ${f.evidence}${f.why ? ` (${f.why})` : ''}`)
  for (const rule of refused) console.log(`NOTE ${rule} can't be lifted: it is about reading or use.`)
  for (const rule of unevidenced) console.log(`NOTE ${rule} in direction.json has no evidence id, so it is not lifted.`)
  console.log(`\nSCREENSHOTS ${out}\n${report.screenshots.map(s => `  ${s}`).join('\n')}`)
  console.log(`\nRESULT ${fails} FAIL, ${warns} WARN${lifted.length ? `, ${lifted.length} lifted` : ''}`)
}
process.exitCode = fails ? 1 : 0
