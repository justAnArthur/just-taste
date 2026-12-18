#!/usr/bin/env node
// The public library without the MCP: search it and look at an item, for a session that has no just-taste tools
// (the server isn't configured in this project, or was added after the session started). Read-only, no sign-in.
//
//   node library.mjs search "<words>" [--kind site|section] [--section hero] [--style dark]… [--limit 12]
//   node library.mjs view <id> [--out .just-taste/library]
//
// `view` saves <id>-first.jpg (the first screen at 1440) and <id>-sheet.jpg (the whole page cut into columns, so a
// tall capture reads in one picture) and prints their paths; open them to look. Node 22+ and an installed Chrome.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { launch, sleep } from './lib/chrome.mjs'

const ORIGIN = (process.env.JUST_TASTE_ORIGIN ?? 'https://just-taste-three.vercel.app').replace(/\/$/, '')
const [command, subject, ...rest] = process.argv.slice(2)
const flags = name => rest.flatMap((arg, i) => (arg === `--${name}` && rest[i + 1] ? [rest[i + 1]] : []))
const usage = 'usage: node library.mjs search "<words>" [--kind k] [--section s] [--style s]… | view <id> [--out dir]'
if (!subject || !['search', 'view'].includes(command)) {
  console.error(usage)
  process.exit(2)
}

const browser = await launch()
const { page } = browser
const open = async url => {
  const loaded = page.once('Page.loadEventFired', 30_000)
  await page.send('Page.navigate', { url })
  await loaded
  await sleep(300)
}

try {
  if (command === 'search') {
    const params = new URLSearchParams({ q: subject })
    for (const name of ['kind', 'section']) if (flags(name)[0]) params.set(name, flags(name)[0])
    for (const style of flags('style')) params.append('style', style)
    await open(`${ORIGIN}/library?${params}`)
    const limit = Number(flags('limit')[0] ?? 12)
    // Each card links to /i/<id>; its text is the title, then where it came from.
    const hits = await page.evaluate(`[...new Map([...document.querySelectorAll('a[href^="/i/"]')]
      .map(a => [a.getAttribute('href').slice(3), a.innerText.replace(/\\s+/g, ' ').trim()])
      .filter(([, text]) => text)).entries()].slice(0, ${limit})`)
    if (!hits.length) console.log(`nothing for "${subject}"; try fewer words, or drop a filter`)
    for (const [id, text] of hits) console.log(`${id} · ${text}`)
  } else {
    const id = subject
    const out = resolve(flags('out')[0] ?? '.just-taste/library')
    mkdirSync(out, { recursive: true })
    await open(`${ORIGIN}/i/${id}`)
    const found = await page.evaluate(`(() => {
      const urls = [...new Set(document.documentElement.innerHTML.match(/https:\\/\\/[a-z0-9]+\\.public\\.blob\\.vercel-storage\\.com\\/library\\/${id}\\/[^"'\\\\ )]+/g) ?? [])]
      return { title: document.querySelector('h1')?.innerText ?? '', desktop: urls.find(u => /\\/image\\.webp$/.test(u)), mobile: urls.find(u => /\\/mobile\\.webp$/.test(u)) }
    })()`)
    if (!found.desktop) throw new Error(`no capture found for ${id}; is the id right? (${ORIGIN}/i/${id})`)

    // Pictures are laid out with CSS backgrounds and photographed, so no canvas (and no CORS) is involved.
    const shoot = async (html, width, height, file) => {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
      await open(`data:text/html;charset=utf-8,${encodeURIComponent(`<body style="margin:0;background:#888">${html}</body>`)}`)
      await page.evaluate(`Promise.all([...document.images].map(i => i.decode().catch(() => null))).then(() => true)`)
      await sleep(400)
      const shot = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 80, clip: { x: 0, y: 0, width, height, scale: 1 } })
      writeFileSync(join(out, file), Buffer.from(shot.data, 'base64'))
      return join(out, file)
    }
    const size = await (async () => {
      await open('about:blank')
      return page.evaluate(`new Promise(done => { const i = new Image(); i.onload = () => done([i.naturalWidth, i.naturalHeight]); i.onerror = () => done(null); i.src = ${JSON.stringify(found.desktop)} })`)
    })()
    if (!size) throw new Error(`the capture didn't load: ${found.desktop}`)
    const [w, h] = size
    const first = await shoot(`<img src="${found.desktop}" style="display:block;width:1440px">`, 1440, 900, `${id}-first.jpg`)

    // The sheet: columns 360px wide, each a slice of the page; enough slice height to keep it to six columns.
    const column = 360
    const scaled = (h * column) / w
    const slice = Math.max(1600, Math.ceil(scaled / 6))
    const columns = Math.ceil(scaled / slice)
    const cells = Array.from({ length: columns }, (_, i) =>
      `<div style="width:${column}px;height:${slice}px;background:url('${found.desktop}') 0 ${-i * slice}px/${column}px auto no-repeat #fff"></div>`,
    ).join('')
    const sheet = await shoot(`<div style="display:flex;gap:10px">${cells}</div>`, columns * (column + 10) - 10, slice, `${id}-sheet.jpg`)
    let mobile
    if (found.mobile) mobile = await shoot(`<img src="${found.mobile}" style="display:block;width:390px">`, 390, 844, `${id}-mobile-first.jpg`)

    console.log(`${id} · ${found.title}\n${ORIGIN}/i/${id}\n  ${first}\n  ${sheet}${mobile ? `\n  ${mobile}` : '\n  (no phone capture for this item: judge the phone layout from your own page)'}`)
    console.log(`  full capture: ${found.desktop}`)
  }
} finally {
  await browser.close()
}
