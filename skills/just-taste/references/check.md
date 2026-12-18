# The check

```bash
node <skill>/scripts/check.mjs <url or path/to/index.html> [--json] [--widths 1440,768,390] [--scheme auto|light|dark|both] [--cookie name=value]
node <skill>/scripts/lint.mjs <source files or folders> [--json]
```

`check.mjs` serves a local file over http (never `file://`), opens it in a headless Chrome at each
width, takes the first screen, scrolls down a screen at a time with real wheel events (so smooth-scroll
libraries and lazy content behave as for a visitor), measures each screen, returns to the top,
measures the page, and saves `<width>-first.jpg`, `<width>-full.jpg` and `report.json` to
`.just-taste/check/`. `--cookie` (repeatable) sends a cookie with the page, to measure a signed-in screen
with a session from a local test sign-in. Findings are merged across widths; the worst level wins. Exit code 1 while any
`FAIL` is open.

- **Colour schemes:** `--scheme auto` (the default) renders light, and dark as well when the page answers
  `prefers-color-scheme` (a media query, `light-dark()`, or `color-scheme: light dark`). Dark screenshots
  are named `<width>-dark-…`, and findings name the scheme (`390 dark`).
- **What changed:** each run copies the last run's screenshots to `previous/` and prints, per full-page
  screenshot, the share that changed and where (in tenths of the page's height). Every change listed should be
  one you made on purpose; an unstyled block, a section that moved or a scheme that broke shows up here first.
- **Dev servers:** development overlays (Next's badge, Vite's error overlay, Astro's and Nuxt's toolbars) are not
  part of the page and never count as covering text, so the check runs on `next dev` as it does on a build.

Every `FAIL` gets fixed. Every `WARN` is wrong unless you can defend it to a designer in one sentence;
if the defence is a specimen, lift it in `direction.json` instead of arguing.

## Reading and use (never lifted)

| Id | Fires when | Fix |
| --- | --- | --- |
| `headline-lines` | FAIL: a heading or the first screen's main line runs over two lines at any width | Cut words, then widen the column, shrink last ([copy.md](copy.md) §2). |
| `overflow` | FAIL: the page is wider than the screen; names the culprits | No fixed widths wider than the viewport; check long words and big type. |
| `covered-text` | FAIL: while scrolling, text sits under another element (sticky and fixed bars, dev overlays and the closed part of a `<details>` excepted) | Move what covers it, or give the text its own space. |
| `text-spill` | FAIL: text runs more than 4 px out of its own box (a table cell, a grid tile) into the next | Let it wrap, give the column room, or shorten it. |
| `dead-action` | WARN: a link to `#`, `javascript:` or nowhere | A real destination, or say on the page where it will lead and list it in the report ([copy.md](copy.md) §5). |
| `broken-images` | FAIL: an image failed to load | Fix the path; download pictures into the project. |
| `placeholder` | FAIL: lorem ipsum, Acme, John Doe and the like in the rendered text | Real content, or a marked sample listed in the report. |
| `body-size` | FAIL under 15 px; WARN under 16 px on desktop (running text: the size most paragraph characters use) | 16–20 px. |
| `contrast` | FAIL under 3:1; WARN under AA (4.5:1, large text 3:1), on flat backgrounds only | Darken the text or lighten the ground. |
| `tiny-text` | WARN: three or more text blocks under 12 px | Small text 13–15 px. |
| `leading` | WARN: running text leading under 1.3 | 1.45–1.6. |
| `line-length` | WARN: running text over about 90 characters a line | `max-width` around 62ch. |
| `font-failed` | WARN: a declared font face failed to load | Fix the font URL or the `@font-face`. |
| `tap-targets` | WARN (phone): more than two controls under 24 px with another control within 8 px (links inside running text exempt) | 44 px targets, 24 px at least with space around. |
| `reduced-motion` | WARN: animations with no `prefers-reduced-motion` rule anywhere | Give each animation a reduced state ([craft.md](craft.md) §5). |
| `script-error` | WARN: an uncaught error while loading | Fix it; a broken script can hide content. |

## Hierarchy and fullness (liftable)

| Id | Fires when | Fix |
| --- | --- | --- |
| `timid-hero` | WARN (desktop): the largest type on the first screen is under 4.5vw and no picture fills a quarter of it | Display 7–10vw, or let a picture lead. |
| `font-count` | WARN at three families with 2%+ of the text; FAIL above three | One, two at most. |
| `size-steps` | WARN: more than eight text sizes with 1%+ of the text | Two or three sizes doing the work. |
| `few-pictures` | FAIL (desktop): fewer real pictures than `minPictures` (default 4); rasters and video at least 160×120, not SVG | [imagery.md](imagery.md). |
| `empty-screens` | WARN (desktop): two or more screens under 15% filled | Scale, full content, a field of colour. |

## Devices (liftable)

| Id | Fires when |
| --- | --- |
| `eyebrow` | a short small line (2–44 characters, at most half the heading's size) right above a heading; WARN for one, FAIL for two or more |
| `micro-label` | three or more labels of 14 px or less, uppercase and tracked 0.05 em or more, outside navigation and buttons |
| `mono` | 3% or more of the text in a monospace face (measured, not by name) outside code, tables, forms and `[data-ui]` |
| `numbering` | two or more labels like 01, (02), [03], Step 2 |
| `hairline` | three or more 1 px rules at least 240 px wide |
| `outlined-box` | three or more boxes outlined in 1 px on all sides |
| `gradient` | a gradient background over 2% of the screen that isn't a neutral scrim |
| `gradient-text` | FAIL: text filled with a gradient |
| `glass` | two or more `backdrop-filter` surfaces |
| `shadow` | three or more boxes with a soft shadow (blur 8 px or more) |
| `card-row` | two or more rows of three or more same-width filled boxes; every row of a tile grid counts, whatever draws the tiles |
| `icon-cards` | FAIL: a row of three or more cards that each open with a small icon |
| `accent-word` | a heading with one word set apart by colour, italics, face or gradient |
| `emoji` | emoji in the text |
| `centred` | over 70% of the running text centred (not on phones) |
| `palette-warm-editorial` | a cream ground (large area) with a terracotta action |
| `palette-violet` | violet or indigo fields or actions |
| `palette-night-neon` | a near-black ground whose only action colour is one neon |

Tables, forms, code and anything inside an element with `data-ui` (a real interface fragment) are
judged by their own conventions and skipped by the device checks.

## Lifting a rule

When a specimen you studied uses the device and your page uses it for a reason (SKILL.md § Earned
exceptions), add it to `.just-taste/direction.json`:

```json
{
  "minPictures": 4,
  "allow": [{ "rule": "hairline", "evidence": "5f0c…", "why": "the pricing ledger's rows" }]
}
```

The check then lists it as `LIFT` instead of counting it. Evidence is a specimen id, the URL of a
site the user named, or `brand` for the brand's own palette. A rule without evidence is not lifted; a
rule about reading or use can't be lifted at all, and the check says so. Add a lift once the check
flags the rule, not in advance. A lift silences the check, not the critic, who judges whether it was
earned ([critique.md](critique.md) §3).

## lint.mjs

Scans source files (HTML, JSX/TSX, Vue, Svelte, Astro, CSS, Markdown) and skips `<pre>`/`<code>`:

| Id | Level | Catches |
| --- | --- | --- |
| `placeholder` | FAIL / WARN | lorem ipsum, Acme, John Doe; placeholder image services |
| `zoom-blocked` | FAIL | `user-scalable=no`, `maximum-scale=1` |
| `stock-words` | WARN | elevate, seamless, unleash, empower, supercharge, next-generation, cutting-edge… |
| `vague-action` | WARN | buttons reading Get started, Learn more, Click here, Submit |
| `round-number` | WARN | 10,000+, 50k+, 99.9% (check they're real and from the brief) |
| `transition-all` | WARN | `transition: all`, `transition-all` |
| `viewport-height` | WARN | `100vh`, `h-screen` (use `svh`/`dvh`) |
| `bounce` | WARN | bounce, ping, pulse, elastic and overshooting curves |
| `outline-none` | WARN | focus outline removed with no `focus-visible` style on the line |
| `emoji` | WARN | emoji in source |
| `em-dashes` | WARN | more than eight em dashes across the scanned files |

A line ending in `just-taste-ignore` (in a comment) is skipped; use it for the rare true exception and
say why in the comment.
