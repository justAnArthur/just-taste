# Search tactics

## The filters

`search_designs` takes words (`query`) and filters. Use them together: filters narrow, words rank.

| Filter     | Values                                                                                                                                                                                         |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kind`     | `site` (a whole page), `section` (one part of a page), `interaction` (motion), `image` (a saved picture)                                                                                       |
| `styles`   | any of `minimal`, `dark`, `light`, `brutalist`, `editorial`, `gradient`, `3d`, `illustrative`, `playful`, `corporate`, `luxury`, `retro`, `monochrome`, `colorful`, `glass`, `grid`, `typographic`, `photographic` |
| `section`  | `hero`, `navigation`, `features`, `pricing`, `testimonials`, `logos`, `cta`, `faq`, `footer`, `gallery`, `blog`, `about`, `team`, `contact`, `stats`, `product`, `signup`, `other`             |
| `platform` | `web`, `x`, `pinterest`, `dribbble`, `behance`, `instagram`, `upload`, `other`                                                                                                                 |
| `scope`    | `library` (default, the curated public library), `mine` (the user's saves), `all`                                                                                                              |

`styles` matches any of the listed styles, so two styles widen the search; add words to narrow it.
Page through with `cursor` (the `nextCursor` of the previous answer) when the first page is thin.

## Words that work

Describe what is on the screen, not what the business is.

- Good: "huge condensed sans headline, black on acid green", "pricing as a plain table with hairlines",
  "photo grid with captions in small caps", "hero with a product screenshot tilted in 3D".
- Weak: "fintech landing page", "modern clean website", "startup hero". These return the category
  average, which is what you are trying to leave.

Borrow words from the brief's world: its materials, printed things, numbers, places. A bakery's
price board, a lab's spec sheet or a ferry timetable is a better query than its industry.

## A good set of searches

1. One for the overall mood: `kind: 'site'` plus one or two `styles` plus a phrase.
2. One per important section you must build: `section: 'hero'`, `'pricing'`, `'footer'`… with words
   for what that section must do.
3. One deliberately oblique: a far-off style, or words from the subject's world, to avoid the obvious.
4. `similar_designs` on the one or two hits you like most.

If the user has saves (`scope: 'mine'` returns something), run one search there too: their own taste
outranks the library.

## When results are weak

- Too few: drop a filter, or swap words for a style.
- All the same: change angle (section instead of site, a different style), or follow `similar_designs`
  from the odd one out.
- Off-brief: say what you are avoiding in the words ("no gradients"), or filter by a style that
  excludes it (`monochrome`, `light`).
- Nothing fits after four tries: keep the best two, say the library is thin here, and lean on the
  brief.

## Reading a result

Each result is `{ id, title, kind, tags, source, image, mine }`. `tags` is a summary (styles · section
· motion · keywords). It tells you where to look, not whether it is good: always `view_design` before
keeping one.
