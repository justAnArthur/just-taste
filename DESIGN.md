# just-taste design system

What every page of `apps/web` is built from. It was established by the landing page (`/`), which was
researched in the library with the just-taste skill; the specimens below are its evidence. A new page
starts here; a change to the system changes this file and the token file together.

**Values live in code, not here.** Colours: `@justanarthur/modo-ui`'s roles (`base.css`). Everything
else: [`apps/web/app/design.css`](apps/web/app/design.css), the single source for type, space, buttons
and the field. This file says what each token is for; the hex and px below are for reading, and if they
ever disagree with the code, the code wins and this file is out of date.

## The idea

The library's own judged pictures carry the page; the interface stays out of their way. On the landing
that became: **the Judge's score out of 10 is the caption every picture wears** (in its corner, like a
door number), and every figure on a page is read from the database, never written by hand.

## Specimens

Viewed with `view_design` in the library (notes kept in `.just-taste/references.md` of the landing run):

| Id | Site | What the system takes from it |
| --- | --- | --- |
| `b072110a-a60a-4f86-ae63-9bdc4c76e005` | Work & Co | The page spine: a left column of plain section names, content in the right three quarters. |
| `dac5d858-c9f0-4a87-b933-90fc770086c9` | Are.na | Saying what a thing is as a definition (a./b.), one exact number in bold inside a sentence. |
| `b9b9b370-bca5-48fb-8db2-804936a4877f` | Pentagram | A labelled strip of pictures: the name above each picture and nothing else. |
| `72af2029-159d-406a-ae2a-b7ee008a3118` | teenage engineering | A small number flush in each tile's corner: the score caption. |
| `a13fd3dc-b0d0-46eb-98af-91dab01b0a87` | rsms | Lists as bold name + one plain line, no boxes; quiet closing links with a real count. |
| `229fc1b1-050e-43c6-a541-3b66966a620e` | Spark | A query shown beside the pictures it returns. |

## Colour

modo-ui's neutral roles, light and dark by the visitor's system setting (`color-scheme: light dark`).
There is **no brand accent**: colour comes from the pictures (Work & Co, Pentagram: white page, black
type, colour only in the work). The primary action is ink on the ground, inverted.

| Role | Token | Light | Dark | Use |
| --- | --- | --- | --- | --- |
| ground | `--background` | `#fafafa` | `#171717` | the page |
| surface | `--muted` | `#f4f4f4` | `#1e1e1e` | picture mats, controls' rest state, the dark field |
| ink | `--foreground` | `#171717` | `#f5f5f5` | running text at full strength, the primary button's fill |
| muted | `--muted-foreground` | `#737373` | `#a3a3a3` | captions, meta, axis labels; never running text |
| rule | `--border` | ink at 12% | ink at 12% | only where a line separates real rows (a table, a form field) |
| danger | `--destructive` | modo-ui | modo-ui | destructive actions and errors only |
| field | `.jt-field` | ink as ground | `--muted` as ground | one whole section per page at most |

## Type

One family, modo-ui's sans (Inter Variable). Sentence case everywhere. Left-aligned, ragged right; at
most one centred moment on a page. `font-variant-numeric: tabular-nums` wherever numbers line up
(scores, counts, hex values).

| Class | Size (390 → 1440) | Leading | Tracking | Weight | For |
| --- | --- | --- | --- | --- | --- |
| `jt-display` | 44 → 120 px | 0.92 | -0.04em | 600 | the one main line of a *show* page |
| `jt-close` | 36 → 96 px | 0.98 | -0.035em | 600 | a page's closing link, if it has one |
| `jt-heading` | 32 → 56 px | 1.02 | -0.03em | 600 | section headings on *show* pages |
| `jt-title` | 22 px | 1.15 | -0.015em | 600 | the page title on *operate* screens |
| `jt-text` | 18 px, max 62ch | 1.55 | 0 | 400 | running text |
| `jt-label` | 16 px | 1.35 | 0 | 400/500 | labels, list names, controls, dense data |
| `jt-small` | 14 px | 1.35 | 0 | 400 | captions under pictures, the score, meta |

No size below 14 px on a page (modo-ui's own components keep theirs). Headings: two lines at most at
every width; cut words before shrinking type.

## Space

- Margins `--jt-margin` (20 → 40 px), used by every page edge; large things may run to the edge.
- 12-column grid at desktop, gutter `--jt-gap` (24 px). The spine: names in columns 1–3, content 4–12.
- Section gap `--jt-section-gap`: 104 px on a phone, 176 px at desktop. Inside a section: 8–24 px within
  a group, 32–40 px between groups.
- Pictures: radius `--jt-radius-picture` (6 px). Controls: `--jt-radius-control` (8 px). Nothing else
  is rounded; nothing is outlined; no resting shadows.

## Components

- **Buttons** (`jt-button`): flat, one fill (ink on ground), 8 px corners, 48 px tall (`jt-button-dense`:
  44 px on operate screens). `jt-button-quiet` is the secondary: a tint of the text colour. Labels say
  what happens ("Browse the library", "Sign in with GitHub", "Approve"), never "Get started".
- **Operate controls** (`jt-control`): modo-ui's inputs and buttons at 44 px and 16 px text, where a
  form needs modo-ui's states (loading, validation). Plain submits use `jt-button jt-button-dense`;
  Approve/Allow are the ink fill, Reject/Deny/Delete are `jt-button-quiet` (Delete in `--destructive` text).
- **Links** (`jt-link`): underlined at 30% of the text colour, full on hover.
- **The score caption** (`app/_landing/shot.tsx`, `Shot`): the picture cropped from the top in a fixed
  frame, the score as plain tabular figures on a square tab of the ground colour flush in the top-right
  corner (teenage engineering `72af2029`), then title and host in `jt-small` under it. Every published
  picture that has a score wears it; saves are never judged and wear none.
- **The spine** (`Claim` in `app/page.tsx`): a section's name in the left quarter at text size, its
  heading and proof in the rest (Work & Co `b072110a`).
- **The labelled strip** (`app/_landing/strip.tsx`): pictures at one height in their own proportions,
  the name above each, scrolling sideways inside itself on narrow screens (Pentagram `b9b9b370`).
- **Records** (`app/_landing/entry.tsx`): term and value in two columns, spaced not ruled, swatches as
  small squares beside their hex (the agent's `get_design` output, shown as itself).
- **Commands** (`app/_landing/command.tsx`): the command in monospace on a tint of the text colour, a
  Copy button; wraps rather than clips.
- **The field** (`jt-field`): one section per page may take the inverted ground.

## Surfaces

- **Show** (`/`, `/library`, `/i/[id]`, `/c/[id]`): pictures lead; display or heading type; the score
  caption on every judged picture; the spine where a page argues.
- **Operate** (`/sign-in`, `/consent`, `/saves`, `/collections`, `/review`): the system lends type,
  palette, density and the score caption; controls follow conventions (modo-ui's inputs, real forms,
  real buttons). Page title in `jt-title`, text in `jt-text`/`jt-label`.

## Motion

One orchestrated moment per page at most (the landing: the score marks rise into place, 600 ms,
`cubic-bezier(0.22, 1, 0.36, 1)`), and feedback on every control: 150 ms colour or opacity. Transform
and opacity only; never `transition: all`; nothing hides content until a script runs;
`prefers-reduced-motion: reduce` shows the final state.

## Earned exceptions

| Rule (check.mjs) | Evidence | What it carries |
| --- | --- | --- |
| `eyebrow` | Work & Co `b072110a` | The spine's section names sit above their heading on a phone. |
| `mono` (inside `code`) | the subject | Commands and MCP tool names are real code. |
| `timid-hero` (library, collection) | Pentagram `b9b9b370` | A grid of pictures leads the first screen, not one picture or display type. |
| `timid-hero` (operate screens) | Work & Co `b072110a` | Sign-in, consent, saves, collections and review lead with a title and the task. |

This table is the record; the restyle run kept them as `direction-show.json` / `direction-operate.json` in its local `.just-taste/` notes;
check a page with `check.mjs <url> --direction <file>` (and `--cookie` for a signed-in page).

## Avoid

- The dev-tool usual: a near-black page with a glow or gradient, a prompt-box hero, logo strips,
  alternating screenshots of the product, tracked mono micro-labels, 01/02/03 tabs.
- Icon cards, outlined boxes, hairline rules between everything, resting shadows, glass, gradients.
- A brand colour invented to have one; colour belongs to the pictures.
- Any number not read from the database; any picture not from the library or the user's saves.
- Cards around text. A picture is the only thing that gets a frame.
