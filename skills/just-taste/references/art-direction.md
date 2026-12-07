# Art direction template

Write this before building. Keep it short enough to read in a minute; every line is a decision, and
every decision cites a reference id or the brief.

```markdown
## Art direction: <project>

References kept
- <id> <title>: <the one thing taken from it>
- <id> <title>: <…>
- <id> <title>: <…>

Idea: <one sentence: what the page is about visually, taken from the subject>

Palette
- background <#hex>, text <#hex>, accent <#hex> (used for <what, and how rarely>), <more if needed>
- source: <id> / brand

Type
- display: <family>, <size at desktop, e.g. 112px / 0.9 line-height>, <weight>, <case, tracking>
- text: <family>, <size>, <line length in characters>
- source: <id>

Layout
- grid: <columns, margins, gutters>; density: <airy / dense>
- sections, in order, each with its one claim: <hero: …>, <…>
- source: <id>

Imagery and detail
- <what pictures exist or will be made, how they are cropped and framed>
- <borders, rules, textures, how numbers are shown>

Motion
- <what moves, the trigger, the duration and easing>, or "none: <why>"

Avoid
- <the defaults this page would slide into: centred hero with three icon cards, purple gradient, …>
```

## Worked example (shape only)

> References kept: `a1` Field notes studio: the cream page with black ink and a single red; `b7`
> Archive index: the hero is a numbered list, not a slogan; `c3` Night ferry: captions set in small mono
> under every photo.
>
> Idea: the site reads like a printed catalogue of the client's work.
>
> Palette: #f3efe6 paper, #121212 ink, #d33a1f red only for numbers and links (`a1`).
> Type: display a high-contrast serif at 120px, tight; text a grotesk at 17px, 65 characters (`a1`).
> Layout: 12 columns, wide margins; hero is a numbered index of projects (`b7`); one project per screen.
> Imagery: full-bleed photos with mono captions (`c3`). Motion: none, the page turns by scroll only.
> Avoid: gradient blobs, rounded cards, centred hero copy.

## Rules of thumb

- Take one specific thing from each reference. Copying one reference whole is not a direction.
- Exact values beat adjectives: "#111 on #f4f1ea, 96px" beats "dark text on a warm background, big".
- If the brand already has colours or type, they win; references then decide layout and detail.
- Decide the headline size first; most generated pages are timid there.
