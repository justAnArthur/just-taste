# Tells: what generated pages default to (December 2026)

Every look here is used well by somewhere excellent. They are tells because a model reaches for them
when it has not decided anything. Treat each as spent unless a specimen you studied earns it back
(SKILL.md § Earned exceptions). This list dates: each wave of replacements becomes the next wave of
tells, so check "the usual" in the library rather than trusting it blindly.

## The saturated looks

| Look | Recognise it by | Ask instead |
| --- | --- | --- |
| **Warm editorial** | cream or bone ground (#f4f1ea, #faf9f5), a serif display with one italic word, terracotta or rust accent (#d97757, #c4623d) | What colour is the subject's own material? |
| **Night neon** | near-black (#0b0b0b, #0a0a0a, #111) with one acid green, electric blue or vermilion accent, a glow, maybe a grid background | Where and when is this used? Does the dark come from the specimens or from "tech"? |
| **Violet glow** | indigo-to-violet gradients, purple glows, glass cards (hue 245–295) | Which specimen has this palette, and why would this subject? |
| **Broadsheet** | hairline rules everywhere, zero radius, italic serif headlines, tracked mono labels, newspaper columns | Is this subject a publication? |
| **Neobrutalist** | flat ink outlines, hard offset shadows, sticker colours | Is the subject a toy or a zine? |
| **The kit** | shadcn/Tailwind defaults as shipped: one radius everywhere, `rgba(0,0,0,.1)` shadows, slate greys, blue-500 | What did the direction decide instead? |

## Devices

| Device | Check id | Instead |
| --- | --- | --- |
| A small label or pill above a heading ("NEW ·", "FEATURES") | `eyebrow` | Put the information in the heading or the sentence, or drop it. |
| Tiny uppercase letter-spaced labels | `micro-label` | Sentence case at a readable size. |
| Monospace for captions, labels and meta, as "technical" costume | `mono` | The text face; tabular figures where numbers align. Keep mono for real code. |
| 01 / 02 / 03 or "Step 2" on content that is not a sequence | `numbering` | Order by position and size; a real `<ol>` when order matters. |
| Hairline dividers, 1 px outlined boxes, grid lines and crosshairs | `hairline`, `outlined-box` | Space, a step in background tone, a change of scale. |
| Gradient washes, gradient text, gradient buttons | `gradient` | Flat colour or a real picture. A neutral scrim under text on a photo is fine. |
| Frosted-glass panels, floating pill navigation | `glass` | A plain bar; solid surfaces. |
| Soft grey shadows on things at rest, glows | `shadow` | A tone step between surfaces; a shadow only on what really floats. |
| A row of identical cards, each with an icon on top | `card-row`, `icon-cards` | A composed section from the direction. |
| One word in the headline set in italic, serif, colour or underline | `accent-word` | One face, one colour; the words carry the emphasis. |
| Emoji as icons | `emoji` | Real icons drawn for the purpose, or none. |
| Everything centred | `centred` | Left-aligned, one centred moment at most. |

## Compositions

- **The centred hero:** a small label, a headline over two or three lines with one coloured word, a
  grey sentence, two buttons side by side, a product screenshot in a fake browser window beneath.
- **The metric hero:** a giant number, a small label, three stats in a row, a gradient accent.
- **The stock run after the hero:** logo strip, three feature cards, a testimonial carousel, three
  pricing cards with the middle one raised, an FAQ accordion, a gradient call-to-action band, a
  four-column sitemap footer. The commonest failure is a distinctive hero followed by exactly this.
- **Scattered motion:** every section fades and slides up, every card lifts on hover, a bouncing
  "scroll" chevron.

## Words

"Elevate", "seamless", "unleash", "empower", "supercharge", "next-generation", "cutting-edge",
"revolutionise", "game-changer", "all-in-one", "built for the modern…", "Not X. Just Y.", em dashes in
every other sentence, "Get started" and "Learn more" as the only actions, invented round numbers
(10,000+ teams, 99.9% uptime), Acme and John Doe.

## When the brand is the tell

A brand whose own colours are one of the saturated looks keeps them: the brand wins. Lift the palette
rule with `"evidence": "brand"` and keep the rest of the look out: the accent stays off controls and
large fields, a light scheme is designed as carefully as the dark one, and the composition, type and
pictures come from the specimens, not from the look's habits (glow, grid background, tracked mono).

## Model priors

Each model has a first palette and a first layout it returns for a category: warm subjects go cream,
serif and lamplight; tools go black with one neon. Assume your first idea for this category is that
prior. Search "the usual" in the library, see it, and leave it on purpose.
