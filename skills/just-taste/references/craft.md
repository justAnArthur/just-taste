# Craft: the numbers

Defaults for when the direction doesn't say otherwise. A specimen you studied overrides any of them;
write the override in `direction.md`.

## 1. Type

- **Few sizes, far apart.** Two or three sizes do the visible work: one very large, one for text, one
  small. Five is the ceiling. Adjacent steps at least 1.25× apart; the display at least 4× the body.
- **Display:** at desktop, 7–10vw (100–150 px at 1440) for a type-led hero, 4.5–6vw when a picture
  leads; at 390 px, 40–64 px. Leading 0.88–1.05, tracking −0.02 to −0.04 em (never tighter than
  −0.06 em). Set it with `clamp()` so it holds between: `clamp(2.75rem, 1rem + 8vw, 9.5rem)`.
- **All caps:** tracking 0 to +0.04 em, leading about 0.9, and only for short display lines.
- **Text:** 16–20 px (17–18 is a good default), leading 1.45–1.6, 45–75 characters a line (`max-width:
  62ch` or so). Running text in the full ink colour, never a pale grey.
- **Small:** 13–15 px, for captions and meta only; never below 12 px.
- **Families:** one is normal, two is the limit, and if two, clearly different (a grotesk and a serif,
  not two grotesks). Load them properly (`font-display: swap`, preload the display face) and check
  they really loaded; a fallback font ruins the scale.
- **Alignment:** left by default, ragged right. Centre at most one moment on the page. Optically
  align big type: display letters sit inside their box, so pull it left about 0.04–0.06 em.
- **Headings:** `text-wrap: balance`; space above a heading at least twice the space below it.
- **Numbers that line up** use `font-variant-numeric: tabular-nums`.
- **Faces generated pages reach for first:** Inter, Geist, Space Grotesk, Plus Jakarta Sans, DM Sans,
  Outfit, Satoshi, Instrument Serif, Fraunces, Playfair Display. Not banned; pick one only when a
  specimen or the brand points there, not because it's the first that comes to mind.

## 2. Space

- **One grid** (12 columns at desktop is plenty), one pair of margins used everywhere:
  `clamp(1rem, 3vw, 2.5rem)`. Large things run to the edge; don't box every section in 1200 px.
- **Section gaps clearly larger than any gap inside a section:** 120–200 px at desktop, 72–112 px on
  a phone. Inside a group tight (8–24 px), between groups loose.
- **Neighbouring sections never share a composition.** Vary the column split, the scale, the field
  colour, the position of the picture.
- **Fullness:** each desktop screen reads as one poster: one dominant thing and the content it
  carries. One deliberate rest per page, not five.
- **Phone:** its own composition, not the desktop squeezed. No horizontal scroll, tap targets at
  least 44 px, nothing hidden that the desktop shows unless it is decoration.
- `min-height: 100svh` (or `dvh`), never `100vh`, for full-screen sections.

## 3. Colour

- **Roles, not swatches:** ground, surface, ink, muted, accent, accent-ink. Everything references a
  role token.
- **Proportions:** the ground holds 70–90% of a screen; the accent under 5%, on the primary action and
  perhaps one other thing. Or, on purpose, **whole fields:** a section takes one saturated colour edge
  to edge, with a hard step to its neighbour. Several confident fields beat one timid accent on a
  safe neutral.
- **Contrast:** running text at least 4.5:1 (aim for 7:1), large text and controls at least 3:1.
- **Black and white:** a tinted near-black and near-white from the palette read better than #000 and
  #fff, but don't reach for #0b0b0b/#111 by reflex either; take them from the specimens.
- **Dark or light** follows where and when the page is used and what the specimens show, not the
  category ("dev tools are dark").

## 4. Components

- **Buttons:** flat, one fill, either square-cornered or fully round, decided once for the page; 44–56
  px tall; the label says what happens.
- **Navigation:** the wordmark, three to five plain links, one action. A plain bar, not a floating
  glass pill.
- **Cards** only where things are really separate objects of the same kind (products, posts). Not as
  the default container for every paragraph. No icon on top of every card.
- **The footer** is a designed close: the last word of the idea, the action again, the essentials.
  Not a sitemap of forty links on a small site.
- **Real tables** for tabular data, **real forms** with labels, visible focus on everything you can
  tab to.

CSS that bit earlier runs:

- **Resets in `:where()`:** `.page ul { padding: 0 }` outranks every single-class rule after it and
  silently eats their padding; `:where(.page) ul` doesn't.
- **`light-dark()` in a custom property resolves where the property is declared.** `color-scheme:
  light` on a child does not flip tokens declared on the root; redeclare the tokens on the element.
- **Delete a superseded rule; don't override it.** Minifiers merge rules with the same selector, and
  the order you relied on can flip in the production build.

## 5. Motion

- **Budget:** one orchestrated moment (the hero assembling, a transcript playing, a product turning)
  plus feedback on every control. Not a fade-and-slide on every section and a hover lift on every
  card: that is the most recognisable generated motion.
- **Durations:** feedback 100–200 ms (press 120, hover 160); state changes 200–300 ms; one entrance
  500–900 ms. Exits about 70% of the entrance.
- **Easing:** out for entrances `cubic-bezier(0.22, 1, 0.36, 1)`, in-out for moves
  `cubic-bezier(0.65, 0, 0.35, 1)`. No bounce or elastic unless the subject is a toy.
- **Only `transform` and `opacity`** (and `clip-path` with care). Never `transition: all`.
- **Staggers** 40–90 ms between siblings, rises of 12–32 px, once, not on every scroll back.
- **`prefers-reduced-motion: reduce`:** the moment becomes its final state, instantly; feedback stays
  as a colour change.
- **Nothing that hides content until it animates** without a fallback: if the script fails, the page
  must still read.

## 6. Where these numbers come from

Studies of judged galleries (Awwwards Sites of the Day, One Page Love) by the taste-skill project
found the largest type on top-rated pages around 8.4vw against 5.0vw on weak ones, a headline-to-body
ratio of about 4.5, icon-topped card rows on 1% of top pages against 28% of weak ones, tiny tracked
labels on 16% against 57%, gradients on 22% against 52%, and squared buttons on half the top pages.
The same studies found monospace, numbering and thin rules *more* common on top pages, which is why
this skill lifts them with evidence instead of banning them.
