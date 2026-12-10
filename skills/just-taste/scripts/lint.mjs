#!/usr/bin/env node
// Scans page source (HTML, JSX/TSX, Vue, Svelte, Astro, CSS, Markdown) for placeholder and stock copy and fragile
// CSS. The rendered page is check.mjs's job; this catches what is cheaper to see in the source.
//
//   node lint.mjs <files or folders...> [--json]
//
// Exit code 1 when any FAIL is left. A line ending in `just-taste-ignore` is skipped.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative } from 'node:path'

const EXTENSIONS = new Set(['.html', '.htm', '.jsx', '.tsx', '.js', '.ts', '.vue', '.svelte', '.astro', '.css', '.scss', '.md', '.mdx'])
const SKIP = new Set(['node_modules', '.git', '.next', 'dist', 'build', '.just-taste', '.turbo', 'coverage', 'out'])

const RULES = [
  { id: 'placeholder', level: 'FAIL', re: /\blorem ipsum\b|\bdolor sit amet\b/i, fix: 'Write the real content, or a marked sample listed in the report.' },
  { id: 'placeholder', level: 'FAIL', re: /\b(acme( corp| inc)?|john doe|jane doe|your (company|logo) here)\b/i, fix: 'No stock names; real ones or a marked [slot].' },
  { id: 'placeholder', level: 'WARN', re: /\b(placehold\.co|placeholder\.com|via\.placeholder|picsum\.photos|source\.unsplash\.com)\b/i, fix: 'Real pictures, downloaded into the project (imagery.md).' },
  { id: 'stock-words', level: 'WARN', re: /\b(elevate|seamless(ly)?|unleash|empower(s|ing)?|supercharge|next[- ]generation|cutting[- ]edge|revolutioni[sz]e|game[- ]chang(er|ing)|all[- ]in[- ]one|unlock (the|your) (full )?(power|potential))\b/i, fix: 'Say the specific thing: a number, a mechanism, a noun from the inventory (copy.md §4).' },
  { id: 'vague-action', level: 'WARN', re: />\s*(get started|learn more|click here|submit|read more)\s*</i, fix: 'Name the action for what happens: "Start recording", "Book Friday" (copy.md §3).' },
  { id: 'round-number', level: 'WARN', re: /\b(\d{1,3}(,000)+\+|\d+k\+|99\.9+%)(?=[^\d])/i, fix: 'Is this number real and from the brief? Otherwise a marked [metric] slot (copy.md §5).' },
  { id: 'transition-all', level: 'WARN', re: /transition(-property)?\s*:\s*all\b|\btransition-all\b/, fix: 'Transition only transform and opacity.' },
  { id: 'viewport-height', level: 'WARN', re: /(?<![sdl])\b100vh\b|\bh-screen\b|\bmin-h-screen\b/, fix: '100svh / 100dvh (min-h-svh) so phones don\'t jump.' },
  { id: 'bounce', level: 'WARN', re: /\banimate-(bounce|ping|pulse)\b|cubic-bezier\([^)]*-\d|\belastic\b|\bbounce\b(?=\s*[;,)])/, fix: 'Ease out; no bounce unless the subject is a toy (craft.md §5).' },
  { id: 'outline-none', level: 'WARN', re: /^(?!.*focus-visible).*(outline\s*:\s*(none|0)\b|\boutline-none\b)/, fix: 'Keep a visible focus style (:focus-visible).' },
  { id: 'zoom-blocked', level: 'FAIL', re: /user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/, fix: 'Never block zoom.' },
  { id: 'emoji', level: 'WARN', re: /\p{Emoji_Presentation}|[\u{1F300}-\u{1FAFF}]/u, fix: 'Real icons, or none.' },
]

const args = process.argv.slice(2)
const json = args.includes('--json')
const roots = args.filter(arg => !arg.startsWith('--'))
if (!roots.length) {
  console.error('usage: node lint.mjs <files or folders...> [--json]')
  process.exit(2)
}

const files = []
const walk = path => {
  const stat = statSync(path, { throwIfNoEntry: false })
  if (!stat) return
  if (stat.isDirectory()) {
    for (const name of readdirSync(path)) if (!SKIP.has(name)) walk(join(path, name))
  } else if (EXTENSIONS.has(extname(path))) files.push(path)
}
roots.forEach(walk)

const found = []
let dashes = 0
for (const file of files) {
  const lines = readFileSync(file, 'utf8').split('\n')
  const isStyle = /\.(s?css)$/.test(file)
  let inCode = false
  lines.forEach((line, index) => {
    // Code samples on the page keep their own conventions.
    if (/<(pre|code)\b/i.test(line)) inCode = true
    if (inCode) {
      if (/<\/(pre|code)>/i.test(line)) inCode = false
      return
    }
    if (/just-taste-ignore\s*(\*\/|-->|\}|$)/.test(line)) return
    if (!isStyle) dashes += (line.match(/—/g) ?? []).length
    for (const rule of RULES) {
      if (isStyle && ['stock-words', 'vague-action', 'round-number', 'emoji', 'placeholder'].includes(rule.id)) continue
      if (rule.re.test(line)) found.push({ ...rule, re: undefined, file: relative(process.cwd(), file), line: index + 1, text: line.trim().slice(0, 100) })
    }
  })
}
if (dashes > 8) found.push({ id: 'em-dashes', level: 'WARN', fix: 'A few per page at most; use commas, colons and full stops.', file: '', line: 0, text: `${dashes} em dashes in the scanned files` })

const fails = found.filter(f => f.level === 'FAIL').length
if (json) console.log(JSON.stringify({ files: files.length, findings: found, result: { fail: fails, warn: found.length - fails } }, null, 2))
else {
  for (const f of found.sort((a, b) => (a.level === b.level ? 0 : a.level === 'FAIL' ? -1 : 1)))
    console.log(`${f.level.padEnd(4)} ${f.id} ${f.file ? `${f.file}:${f.line}` : ''}  ${f.text}\n     → ${f.fix}`)
  console.log(`\nRESULT ${fails} FAIL, ${found.length - fails} WARN in ${files.length} files`)
}
process.exitCode = fails ? 1 : 0
