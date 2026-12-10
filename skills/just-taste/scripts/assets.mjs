#!/usr/bin/env node
// Real pictures of a subject's world from open collections (Openverse, Wikimedia Commons), only under licences that
// allow commercial use, downloaded into the project with their credit recorded. No API keys.
//
//   node assets.mjs "<query>" [--limit 12] [--min-width 1200]     list candidates, each with a ref
//   node assets.mjs --get <ref> [--dir assets]                     download one, record its credit
//   node assets.mjs --credits [--dir assets]                       print the credit lines for the page
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : fallback
}
const dir = flag('dir', 'assets')
const creditsFile = join(dir, 'credits.json')
const AGENT = 'just-taste-skill/1.0 (design references; https://github.com/justAnArthur/just-taste)'
const OPEN = new Set(['cc0', 'pdm', 'by', 'by-sa'])

const readCredits = () => (existsSync(creditsFile) ? JSON.parse(readFileSync(creditsFile, 'utf8')) : [])
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const strip = html =>
  String(html ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|\w+);/g, (whole, name) => (name.startsWith('#') ? String.fromCodePoint(Number(name.slice(1))) : (ENTITIES[name] ?? whole)))
    .replace(/\s+/g, ' ')
    .trim()

async function openverse(query, limit) {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&license_type=commercial&page_size=${limit}&mature=false`
  const response = await fetch(url, { headers: { 'user-agent': AGENT } })
  if (!response.ok) throw new Error(`Openverse: ${response.status}`)
  const { results } = await response.json()
  return results
    .filter(r => OPEN.has(r.license))
    .map(r => ({
      ref: `ov:${r.id}`,
      title: r.title,
      author: r.creator ?? 'unknown',
      license: `CC ${r.license.toUpperCase()}${r.license_version ? ` ${r.license_version}` : ''}`.replace('CC PDM', 'Public domain').replace('CC CC0', 'CC0'),
      licenseUrl: r.license_url,
      source: r.foreign_landing_url,
      file: r.url,
      width: r.width,
      height: r.height,
      from: `Openverse · ${r.source}`,
    }))
}

async function commons(query, limit) {
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6' +
    `&gsrlimit=${limit}&gsrsearch=${encodeURIComponent(`${query} filetype:bitmap`)}&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=2400`
  const response = await fetch(url, { headers: { 'user-agent': AGENT } })
  if (!response.ok) throw new Error(`Commons: ${response.status}`)
  const { query: found } = await response.json()
  return Object.values(found?.pages ?? {})
    .map(page => {
      const info = page.imageinfo?.[0]
      const meta = info?.extmetadata ?? {}
      const license = strip(meta.LicenseShortName?.value)
      return {
        ref: `wc:${page.pageid}`,
        title: strip(meta.ObjectName?.value) || page.title.replace(/^File:/, '').replace(/\.\w+$/, ''),
        author: strip(meta.Artist?.value) || 'unknown',
        license,
        licenseUrl: meta.LicenseUrl?.value,
        source: info?.descriptionurl,
        file: info?.thumburl ?? info?.url,
        width: info?.width,
        height: info?.height,
        from: 'Wikimedia Commons',
        restricted: meta.Restrictions?.value,
      }
    })
    .filter(r => r.file && /^(cc0|public domain|pd|cc by(-sa)? [\d.]+)/i.test(r.license) && !/nc|nd/i.test(r.license) && !r.restricted)
}

async function search(query) {
  const limit = Number(flag('limit', 12))
  const minWidth = Number(flag('min-width', 1200))
  const settled = await Promise.allSettled([openverse(query, limit), commons(query, limit)])
  for (const s of settled) if (s.status === 'rejected') console.error(`(skipped: ${s.reason.message})`)
  const all = settled.flatMap(s => (s.status === 'fulfilled' ? s.value : []))// Openverse doesn't always know a size; those stay, marked ?×?.
    .filter(r => r.width == null || r.width >= minWidth)
  if (!all.length) return console.log(`nothing over ${minWidth}px for "${query}"; try other words from the inventory, or --min-width 800`)
  writeFileSync(join(cacheDir(), `${slug(query)}.json`), JSON.stringify(all))
  for (const r of all) console.log(`${r.ref.padEnd(14)} ${r.width ?? '?'}×${r.height ?? '?'}  ${r.title.slice(0, 60)}\n               ${r.author.slice(0, 40)} · ${r.license} · ${r.source}`)
  console.log(`\n${all.length} candidates. Look at the source pages, then: node assets.mjs --get <ref>`)
}

const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)
const cacheDir = () => {
  const path = join('.just-taste', 'assets-search')
  mkdirSync(path, { recursive: true })
  return path
}
const fromCache = ref => {
  const path = cacheDir()
  for (const name of readdirSync(path)) {
    const hit = JSON.parse(readFileSync(join(path, name), 'utf8')).find(r => r.ref === ref)
    if (hit) return hit
  }
  return null
}

async function get(ref) {
  const found = fromCache(ref)
  if (!found) throw new Error(`${ref} is not in a recent search; search again first`)
  const response = await fetch(found.file, { headers: { 'user-agent': AGENT } })
  if (!response.ok) throw new Error(`download failed: ${response.status}`)
  const type = response.headers.get('content-type') ?? ''
  const extension = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : type.includes('gif') ? 'gif' : 'jpg'
  mkdirSync(dir, { recursive: true })
  const name = `${slug(found.title) || ref.replace(':', '-')}.${extension}`
  writeFileSync(join(dir, name), Buffer.from(await response.arrayBuffer()))
  const credits = readCredits().filter(c => c.ref !== ref)
  credits.push({ ref, file: join(dir, name), title: found.title, author: found.author, license: found.license, licenseUrl: found.licenseUrl, source: found.source })
  writeFileSync(creditsFile, JSON.stringify(credits, null, 2))
  console.log(`saved ${join(dir, name)}\ncredit: ${line(credits.at(-1))}`)
}

const line = c => `"${c.title}" by ${c.author}, ${c.license}${c.licenseUrl ? ` (${c.licenseUrl})` : ''}, via ${c.source}`

try {
  if (args.includes('--credits')) {
    const credits = readCredits()
    if (!credits.length) console.log('no credits recorded yet')
    for (const c of credits) console.log(`${c.file}: ${line(c)}`)
  } else if (args.includes('--get')) await get(flag('get'))
  else {
    const query = args.find((arg, i) => !arg.startsWith('--') && !args[i - 1]?.startsWith('--'))
    if (!query) {
      console.error('usage: node assets.mjs "<query>" | --get <ref> | --credits')
      process.exit(2)
    }
    await search(query)
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
