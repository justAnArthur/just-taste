---
name: just-taste
description: Art direction for web pages from real, curated websites. Searches the just-taste library (sites cut into sections such as heroes, pricing and footers, plus the user's own saves), studies the best matches, writes a direction that cites them, builds it, then measures the page in a real browser and compares it with the references until it holds up. Use it whenever you design, redesign, restyle, polish or review a landing page, marketing site, portfolio, product page, one-pager, section or any public web page, in any stack; when the user wants references, inspiration or a moodboard; when they say "make it look like…", "make it better" or that a page looks generic, templated or AI-made; and when they mention their just-taste saves or collections. Not for backend work or for dashboards and app screens where no visual design was asked for. Needs the just-taste MCP server for research; without it the skill still runs and says so.
---

# just-taste

Asked to make a page look good, a model returns the average of every page it has seen: a centred
headline over a sentence, a small label above it, three cards with icons, a soft gradient, a grey
shadow. Nothing in it is wrong and nothing in it was decided.

This skill makes the decisions on evidence. The library holds real, judged websites cut into sections;
you search it from what belongs to *this* subject, look at the pictures, keep a few, and every choice
on the page traces back to one of them or to the brief. Then you measure what you built and set it
beside them.

What it is not: a house style. The rules below are defaults that generated pages fall into. Any of
them can be lifted when a reference you studied does it well and the page uses it for a reason
(§ Earned exceptions). The evidence decides, not a list.

Work in the project's root. Working notes go to `.just-taste/` there (add it to `.gitignore` unless
the user wants the notes kept). In commands below, `<skill>` is this skill's folder. The scripts need
Node 22+ and an installed Chrome, Edge or Chromium; they install nothing.

## Before anything: the tools

Look for `search_designs`, `view_design`, `get_design`, `page_sections`, `similar_designs`,
`list_collections`, `get_collection`, `save_design`, `upload_image` (your client may prefix them, as in
`mcp__just-taste__search_designs`). If they are missing, tell the user once:

```bash
claude mcp add --transport http just-taste https://just-taste-three.vercel.app/api/mcp
```

(other clients: add that URL as a remote MCP server; it signs in with OAuth on first use). A server
added now loads only in the next session, so carry on with the public library, which needs no
sign-in:

```bash
node <skill>/scripts/library.mjs search "<words>" [--kind site] [--section hero] [--style dark]
node <skill>/scripts/library.mjs view <id>
```

`search` prints `id · title · source` lines; `view` saves the first screen and a contact sheet of the
whole page and prints their paths: open them, that is your `view_design`. Without the MCP you have no
`get_design`, `similar_designs` or saves: read colours off the pictures, and say in the report which
tools the run went without.

## The run

Steps 1 to 5 decide whether the page is any good. Do them in order and write their notes down; a
direction that only exists in your head drifts back to the average while you code.

### 1. Facts

Read the brief and the project. Write `.just-taste/brief.md` with facts only, no aesthetics:

- **What, for whom, and the one action** the page must earn.
- **The surface:** *persuade* (landing, pricing, campaign), *show* (portfolio, gallery, event),
  *read* (docs, article, blog) or *operate* (an app screen). On *read* and *operate* the direction
  lends type, palette, density and one signature detail; it never takes over navigation, layout or
  controls.
- **What already exists:** brand colours, fonts, logo, a design system or tokens in the code (CSS
  custom properties, Tailwind theme, component library). They win; research then decides composition
  and detail around them. If the product has its own UI kit, draw every product fragment on the page
  (a status cell, a row, a chart) with its real components, not a flat redrawing.
- **Sites the user named** ("like linear.app", "position it like ora.ai"): they outrank the library.
  Note what the user wants from each: its look, or its structure and words (sections, actions, the
  offer). Step 3 studies them first.
- **What pictures truly exist:** product screenshots or a real interface, the client's photos, an
  image tool you can call, or nothing. Do not plan around pictures you don't have.
- **The stack** and where the page lives.

If the brief is vague, decide, and state your reading in one line. Ask only when a missing fact blocks
the work (no product name, no idea what it does).

### 2. Inventory and argument

**Inventory:** in `brief.md`, list eight to twelve things that belong to this subject and to no
competitor: what its name means; its numbers (price, size, minutes, year, count); its constraint (one
batch a week, by appointment, open source); its materials, places and objects; its rituals and hours;
the printed or on-screen things of its world (a receipt, a ticket, a terminal, a spec sheet, a label);
its real output (what the product produces, shown as itself). This list feeds the idea, the searches
and the copy.

**Argument:** list the page as claims with their proof, one line per section, in order. A section with
no claim is deleted. This is how you avoid the stock run of hero, logos, three features, testimonial,
pricing, call to action, and it is your list of section searches. See
[references/copy.md](references/copy.md) §1.

### 3. Research

The library is the point of this skill. Full protocol, filters, query words and failure notes:
[references/research.md](references/research.md). The short form:

1. **The usual.** Search the category plainly, the way the average would ("dev tool landing page",
   `kind: 'site'`), and `view_design` three hits. Write down in one line each what they share: that is
   the rut this page must leave, seen rather than imagined. Use it in the competitor test (step 4)
   and in the critique.
2. **Mood:** two or three searches from the inventory, not the category, from different angles:
   layout, type, imagery, texture. Filters narrow (`kind`, `styles`, `section`); words rank.
3. **One search per claim** in the argument, with `section` set and words for what that section must
   show: "pricing as a plain ledger with tabular figures", not "pricing table".
4. **Widen and drift:** `similar_designs` from the one or two hits you like most, and one search far
   from the brief (a word from the subject's world, or a style it would never pick).
5. **The user's own taste:** sites the user named come first: `search_designs` the domain, and if
   the library hasn't got it, open the live site with `node <skill>/scripts/check.mjs <url> --out
   .just-taste/refs/<host>` and study its screenshots. Their specimen's id is the URL. Then, if
   `scope: 'mine'` or `list_collections` returns anything, search there too; their saves outrank the
   library.

**Look before you keep.** `view_design` every candidate you might use, desktop and `variant: 'mobile'`
for the ones that matter. Reject most. Titles and tags describe the subject, never the quality.

**Keep five to eight, one thing from each,** at most one per site, and write a specimen for each in
`.just-taste/references.md`:

```
<id> · <title> · <source url>
takes:   <the component, named so precisely someone could find it on the page from your words>
leaves:  <what you deliberately don't take: its colours, its product, its copy>
becomes: <what it turns into for this subject, from the inventory>
```

"Nice layout" is not a specimen. If you can't fill `becomes:` from the inventory, the reference is
decoration: drop it. Then `get_design` the keepers for exact hex values, fonts and sections, and
`page_sections` when one site's whole page rhythm is worth studying.

### 4. Direction

Write `.just-taste/direction.md` from what you kept, every line citing a specimen id or the brief.
Template and a worked example: [references/direction.md](references/direction.md).

- **The idea,** one sentence, both blanks filled from the subject:
  > On this page, **[something that belongs to the subject]** becomes **[a device the references point to]**.
- **The competitor test:** put the nearest competitor, or "the usual" from step 3, into the sentence
  and into your section list. If it still fits, the idea came from the category: go back to the
  inventory and search again with the idea as the query.
- **Tokens with roles:** ground, surface, ink, muted, accent, accent-ink as hex (from `get_design`,
  the brand, or the subject's own materials); type families and the scale in px with leading and
  tracking; spacing scale; radius; one decision on buttons.
- **The hero,** then each section in argument order with the specimen it draws on, and **neighbours
  never share a layout.**
- **The signature detail** someone would screenshot, and **the motion:** one orchestrated moment plus
  feedback on controls, or none on purpose.
- **Avoid:** the defaults this page would slide into, starting with what you saw in "the usual".

Also write `.just-taste/direction.json`; the check script reads it:

```json
{ "minPictures": 4, "allow": [{ "rule": "mono", "evidence": "<id>", "why": "a real spec table" }] }
```

Show the user the idea sentence, the specimens and the hero line in a few lines. Continue unless they
object; with nobody watching (a background or side session), put them at the top of the report and
continue.

### 5. Words

Write the page as a copy deck, plain text, before markup: [references/copy.md](references/copy.md).
Headlines in two lines or fewer at every width (do the character arithmetic), one supporting sentence,
one primary action named for what it does, every section's content complete. Proof is never invented:
no customers, quotes, logos, press or statistics the brief didn't give; mark sample content and list
it in the report. Never take words from a reference.

### 6. Build, still

Build in the project's stack with motion off in your head; a page that needs animation to look
finished isn't. Order: tokens as CSS custom properties (or the project's token system) → the hero at
desktop and phone width (the big thing big, the small things small) → each section from its line in
the direction and its specimen, carrying the idea all the way down, footer included → pictures
([references/imagery.md](references/imagery.md): the project's own, generated, real ones from open
collections with credits via `node <skill>/scripts/assets.mjs "<query>"`, or drawn from the subject;
never a picture from a reference) → states: real links and buttons, visible focus, alt text, a phone
layout composed on its own. Numbers for type, space and colour: [references/craft.md](references/craft.md).

### 7. Check

```bash
node <skill>/scripts/lint.mjs <source files or folders>
node <skill>/scripts/check.mjs <url or path/to/index.html>
```

`lint.mjs` scans the source for placeholder and stock copy and fragile CSS. `check.mjs` opens the
page in a real browser at 1440, 768 and 390 px, in the dark scheme too when the page has one, scrolls
it like a visitor, measures it, and saves full-page and first-screen screenshots to
`.just-taste/check/`. Run it on the dev server; development overlays are ignored. Fix every `FAIL`;
treat each `WARN` as wrong unless you can defend it in one sentence. From the second run on it lists
what changed on each screenshot since the last one: every change there should be one you made on
purpose (a lost block of styles shows up here and nowhere else). What each finding means and how to
lift one: [references/check.md](references/check.md).

### 8. Look

Passing the check means nothing known-bad was measured, not that the page is good. Open the
screenshots and critique them with [references/critique.md](references/critique.md): if you can, in a
fresh subagent that gets the screenshots, the brief and the specimens but not your reasoning, so your
intentions don't grade your work. Then the reference pass, which is yours (critics skip it):
`view_design` each specimen beside the section that drew on it. Did it take the named thing at the
original's quality? Could a visitor mistake it for the original (then mutate further)? Does it still
look like "the usual"?

Rounds keep a memory in `.just-taste/critique/`: each round's scores and findings, and `decided.md`,
the trade-offs already settled. Every critic after the first reads both and starts by saying which
earlier findings are fixed, so the score tracks the page and not the critic. Fix the three worst
problems, check again, look again, and stop by the rules in critique.md §7: after three rounds, or as
soon as the design score stops rising. A plateau whose top finding is structural (one section
template, repeated) goes back to step 4 for a new composition once; polishing can't move it.

### 9. Move

Now motion, from the direction: the one orchestrated moment done well, feedback on every control
(100–200 ms), and nothing else by default; fade-and-slide on every section reads as generated.
Transform and opacity only, `prefers-reduced-motion` respected. Numbers and recipes in
[references/craft.md](references/craft.md) §5. Run `check.mjs` once more.

### 10. Report

Briefly: the searches you ran; "the usual" in a line; the specimens with ids, what each gave and what
it became; the idea sentence; every exception and its evidence; the final check result and critique
scores, and what still falls short; every found picture with its credit and where the credit sits;
sample content to replace before launch. Offer once to `save_design` any site the user liked along
the way. Don't claim a check you didn't run.

## Earned exceptions

`check.mjs` flags the devices generated pages lean on: eyebrow labels, monospace as costume,
01/02/03 numbering, hairlines and outlined boxes, gradients, glass, resting shadows, rows of identical
icon cards, a styled accent word in the headline, the cream-and-terracotta, violet-glow and
black-with-one-neon palettes ([references/tells.md](references/tells.md)). Real, excellent sites use
every one of them; what makes them tells is use without a reason.

A flagged device stays when all three hold:

1. a specimen you opened with `view_design` uses it, and its `takes:` line names it;
2. on your page it carries information or belongs to the idea (a ledger whose rules separate real
   rows, a spec table in a monospace, steps that really are a sequence), not decoration;
3. it is recorded in `direction.json` under `allow` with that specimen's id.

Never lifted: anything that breaks reading or use (covered or clipped text, contrast, overflow,
broken images, tiny body text, headlines over two lines), and invented proof.

## Special cases

- **An existing brand or design system:** keep its colours, faces and components; search the library
  for composition and detail, passing its look as words ("near-black ground, one warm orange").
- **Redesign or review of an existing page:** run `check.mjs` and `lint.mjs` on it first, critique
  the screenshots, then research from step 3 with the page's real content as the inventory.
- **One section or component:** search that `section`, keep two or three specimens, match the page
  around it, and still check and look.
- **Read and operate surfaces:** the references decide type, palette, density and one detail; layout,
  navigation and controls follow the product's conventions.
- **The brand sits in a tell** (its own colours are night neon, warm editorial or violet glow): the
  brand still wins. Lift the palette rule with `"evidence": "brand"`, then keep the rest of the tell
  out: the accent off every control and field, a light scheme designed as carefully as the dark one,
  and the composition, type and pictures from your specimens rather than from the tell's habits.
- **"Position it like <site>":** take its structure and words (the claim, the order of sections, the
  actions, the offer), not its surface, unless the user asked for the look. Its specimen's `takes:`
  line says which.

## Files

| File | Read it when |
| --- | --- |
| [references/research.md](references/research.md) | Step 3: tools, filters, query words, the protocol, failure notes. |
| [references/direction.md](references/direction.md) | Step 4: the direction template and a worked example. |
| [references/copy.md](references/copy.md) | Steps 2 and 5: the argument, headline arithmetic, truth rules. |
| [references/craft.md](references/craft.md) | Step 6 and 9: type, space, colour and motion numbers. |
| [references/imagery.md](references/imagery.md) | Step 6: where pictures come from, credits, drawing, interface fragments. |
| [references/tells.md](references/tells.md) | Steps 4 and 8: the dated list of generated-page defaults and what replaces them. |
| [references/check.md](references/check.md) | Step 7: every finding, its threshold, and how to fix or lift it. |
| [references/critique.md](references/critique.md) | Step 8: how to look, the score, what to fix first. |
| `scripts/check.mjs` · `scripts/lint.mjs` | Step 7. |
| `scripts/assets.mjs` | Step 6: real pictures from open collections, with credits. |
| `scripts/library.mjs` | Step 3 without the MCP: search the public library and look at an item. |
