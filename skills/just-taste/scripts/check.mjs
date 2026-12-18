#!/usr/bin/env node
// Measures a page in a real browser at 1440, 768 and 390 px: scrolls it like a visitor, checks reading, hierarchy
// and the devices generated pages lean on, and saves screenshots. Lifts what direction.json earns with evidence.
//
//   node check.mjs <url | path/to/index.html> [--json] [--out .just-taste/check] [--direction .just-taste/direction.json]
//                  [--widths 1440,768,390] [--scheme auto|light|dark|both] [--cookie name=value]…
//
// Exit code 1 when any FAIL is left. Node 22+, an installed Chrome, Edge, Chromium or Brave; installs nothing.
import { copyFileSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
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
  console.error('usage: node check.mjs <url | path/to/index.html> [--json] [--out dir] [--direction file] [--widths 1440,768,390] [--scheme auto|light|dark|both] [--cookie name=value]…')
  process.exit(2)
}
const json = args.includes('--json')
const out = resolve(flag('out') ?? '.just-taste/check')
const directionPath = resolve(flag('direction') ?? '.just-taste/direction.json')
const widths = (flag('widths') ?? '1440,768,390').split(',').map(Number)
// Cookies to send with the page (repeatable), to measure a signed-in page: --cookie session=abc
const cookies = args.flatMap((arg, i) => (arg === '--cookie' && args[i + 1]?.includes('=') ? [args[i + 1]] : []))
const HEIGHTS = { 1440: 900, 768: 1024, 390: 844 }
// Colour schemes to render. auto: light, plus dark when the page answers prefers-color-scheme.
const schemeFlag = flag('scheme') ?? 'auto'
if (!['auto', 'light', 'dark', 'both'].includes(schemeFlag)) {
  console.error(`--scheme is auto, light, dark or both, not ${schemeFlag}`)
  process.exit(2)
}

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
// Last run's screenshots move to previous/, so this run can say what changed since (a lost block of styles, a section
// nobody meant to touch).
const previous = join(out, 'previous')
const lastShots = readdirSync(out).filter(name => name.endsWith('.jpg'))
if (lastShots.length) {
  mkdirSync(previous, { recursive: true })
  for (const name of lastShots) copyFileSync(join(out, name), join(previous, name))
}
const browser = await launch()
const { page } = browser
const results = []
const diffs = []
for (const cookie of cookies) {
  const at = cookie.indexOf('=')
  await page.send('Network.setCookie', { name: cookie.slice(0, at), value: cookie.slice(at + 1), url })
}
const answersScheme = `(() => {
  let found = false
  const walk = list => { for (const rule of list) { if (rule.media && /prefers-color-scheme/.test(rule.media.mediaText)) found = true; else if (!found && rule.style && /light-dark\\(/.test(rule.cssText)) found = true; if (rule.cssRules) walk(rule.cssRules) } }
  for (const sheet of document.styleSheets) { try { walk(sheet.cssRules) } catch { /* another origin's sheet */ } }
  const declared = (document.querySelector('meta[name="color-scheme"]')?.content ?? '') + ' ' + getComputedStyle(document.documentElement).colorScheme
  return found || (/light/.test(declared) && /dark/.test(declared))
})()`
let schemes = schemeFlag === 'both' ? ['light', 'dark'] : schemeFlag === 'auto' ? ['light'] : [schemeFlag]
try {
  for (let s = 0; s < schemes.length; s++) for (const width of widths) {
    const scheme = schemes[s]
    const suffix = scheme === 'dark' ? '-dark' : ''
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] })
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
    if (schemeFlag === 'auto' && schemes.length === 1 && (await page.evaluate(answersScheme))) schemes = ['light', 'dark']
    const fold = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 78 })
    writeFileSync(join(out, `${width}${suffix}-first.jpg`), Buffer.from(fold.data, 'base64'))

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

    const metrics = await page.evaluate(`(${measurePage.toString()})(${width})`)
    metrics.covered = [...covered]
    metrics.emptyScreens = emptyScreens
    metrics.consoleErrors = errors
    offError()

    const fullHeight = Math.min(metrics.height, 16_000)
    const full = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 70, captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: fullHeight, scale: 1 } })
    writeFileSync(join(out, `${width}${suffix}-full.jpg`), Buffer.from(full.data, 'base64'))
    results.push({ width, scheme, label: `${width}${suffix ? ' dark' : ''}`, shot: `${width}${suffix}`, metrics, findings: findings(metrics, { minPictures: direction.minPictures ?? 4 }) })
  }
  // What changed since the last run, screenshot by screenshot: compared at 96px wide in the browser.
  await page.send('Page.navigate', { url: 'about:blank' })
  await sleep(200)
  for (const { shot } of results) {
    const before = join(previous, `${shot}-full.jpg`)
    if (!lastShots.includes(`${shot}-full.jpg`) || !existsSync(before)) continue
    const data = file => `data:image/jpeg;base64,${readFileSync(file).toString('base64')}`
    const diff = await page.evaluate(`(async () => {
      const load = src => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = fail; i.src = src })
      const [a, b] = await Promise.all([load(${JSON.stringify(data(before))}), load(${JSON.stringify(data(join(out, `${shot}-full.jpg`)))})])
      const w = 96
      const pixels = img => { const c = document.createElement('canvas'); c.width = w; c.height = Math.max(1, Math.round(img.naturalHeight * w / img.naturalWidth)); const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height); return { h: c.height, d: x.getImageData(0, 0, c.width, c.height).data } }
      const [p, q] = [pixels(a), pixels(b)]
      const rows = Math.max(p.h, q.h)
      const tenths = Array(10).fill(0)
      let changed = 0
      for (let y = 0; y < rows; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        const moved = y >= p.h || y >= q.h || Math.abs(p.d[i] - q.d[i]) + Math.abs(p.d[i + 1] - q.d[i + 1]) + Math.abs(p.d[i + 2] - q.d[i + 2]) > 60
        if (moved) { changed++; tenths[Math.min(9, Math.floor((y / rows) * 10))]++ }
      }
      return { changed: Math.round((changed / (rows * w)) * 100), heights: [p.h, q.h], tenths: tenths.map(n => Math.round((n / (rows * w / 10)) * 100)) }
    })()`)
    diffs.push({ shot, changed: diff.changed, where: diff.tenths.map((n, i) => (n >= 10 ? `${i * 10}–${i * 10 + 10}%` : null)).filter(Boolean), height: diff.heights[0] === diff.heights[1] ? 'same height' : 'height changed' })
  }
} finally {
  await browser.close()
  server?.close()
}

// One line per rule, across widths; the worst level wins. Lifted rules are listed, not counted.
const merged = new Map()
for (const { label, findings: list } of results)
  for (const finding of list) {
    const seen = merged.get(finding.id)
    if (!seen) merged.set(finding.id, { ...finding, widths: [label] })
    else {
      seen.widths.push(label)
      if (finding.level === 'FAIL' && seen.level !== 'FAIL') Object.assign(seen, { level: 'FAIL', detail: finding.detail })
    }
  }
const lifted = [...merged.values()].filter(f => allowed.has(f.id))
const open = [...merged.values()].filter(f => !allowed.has(f.id)).sort((a, b) => (a.level === b.level ? 0 : a.level === 'FAIL' ? -1 : 1))
const fails = open.filter(f => f.level === 'FAIL').length
const warns = open.length - fails

const report = {
  url: target,
  measured: results.map(({ label, metrics: m }) => ({
    width: label,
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
  screenshots: results.flatMap(({ shot }) => [join(out, `${shot}-first.jpg`), join(out, `${shot}-full.jpg`)]),
  changed: diffs,
  result: { fail: fails, warn: warns },
}
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2))

if (json) console.log(JSON.stringify(report, null, 2))
else {
  console.log(`MEASURED ${target}`)
  for (const m of report.measured)
    console.log(
      `  ${String(m.width).padEnd(9)} body ${m.bodySize ?? '–'}px/${m.leading ?? '–'} · ${m.lineLength ?? '–'} ch · largest ${m.largestFirst} · ${m.sizeSteps} sizes · ${m.pictures} pictures · centred ${m.centred} · ${m.families.join(', ')}`,
    )
  console.log('')
  for (const f of open) console.log(`${f.level.padEnd(4)} ${f.id} [${f.widths.join(', ')}]: ${f.detail}\n     → ${f.fix}`)
  for (const f of report.lifted) console.log(`LIFT ${f.id}: ${f.evidence}${f.why ? ` (${f.why})` : ''}`)
  for (const rule of refused) console.log(`NOTE ${rule} can't be lifted: it is about reading or use.`)
  for (const rule of unevidenced) console.log(`NOTE ${rule} in direction.json has no evidence id, so it is not lifted.`)
  if (diffs.length) {
    console.log('\nCHANGED since the last run (every change should be one you meant):')
    for (const d of diffs) console.log(`  ${d.shot.padEnd(9)} ${String(d.changed).padStart(3)}% of the page${d.where.length ? `, at ${d.where.join(', ')} down` : ''} · ${d.height}`)
  }
  console.log(`\nSCREENSHOTS ${out}\n${report.screenshots.map(s => `  ${s}`).join('\n')}`)
  console.log(`\nRESULT ${fails} FAIL, ${warns} WARN${lifted.length ? `, ${lifted.length} lifted` : ''}`)
}
process.exitCode = fails ? 1 : 0
