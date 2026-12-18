# Research on just-taste

## The tools

| Tool | Use it for |
| --- | --- |
| `search_designs` | Finding candidates. Words (`query`) rank; filters narrow. |
| `view_design` | Looking at one: `variant: 'desktop'` (default) or `'mobile'`. Always before keeping it. |
| `get_design` | Exact palette (hex), fonts, styles, motion, framework, description and its sections. |
| `page_sections` | A site's sections in page order, each with an id to view: its rhythm. |
| `similar_designs` | More that look like one you liked (by image). Sections answer with sections. |
| `list_collections` · `get_collection` | The user's own boards. |
| `save_design` · `upload_image` | Keeping a find in the user's saves (step 10). |

Filters of `search_designs`:

| Filter | Values |
| --- | --- |
| `kind` | `site` (a whole page), `section` (one part of a page), `interaction` (motion), `image` (a saved picture) |
| `styles` | any of `minimal`, `dark`, `light`, `brutalist`, `editorial`, `gradient`, `3d`, `illustrative`, `playful`, `corporate`, `luxury`, `retro`, `monochrome`, `colorful`, `glass`, `grid`, `typographic`, `photographic` |
| `section` | `hero`, `navigation`, `features`, `pricing`, `testimonials`, `logos`, `cta`, `faq`, `footer`, `gallery`, `blog`, `about`, `team`, `contact`, `stats`, `product`, `signup`, `other` |
| `platform` | `web`, `x`, `pinterest`, `dribbble`, `behance`, `instagram`, `upload`, `other` |
| `scope` | `library` (default), `mine` (the user's saves), `all` |

Several `styles` match any of them, and the items holding more of them come first. Page on with
`cursor` (the previous `nextCursor`). A result is `{ id, title, kind, tags, source, image, mine }`;
`tags` reads `styles · section · motion · keywords`. An answer with `approximate: true` matched no
word: it is the closest looks, not a match; rephrase before trusting it.

## Words that find things

Describe what is on the screen, concretely, the way you'd brief a designer, not the business:

- Good: "oversized condensed sans headline, black on acid green", "pricing as a plain ledger with
  tabular figures", "photo grid with small captions under each picture", "product screenshot cut
  off by the right edge", "full-bleed field of one colour with a single huge number".
- Weak: "fintech landing page", "modern clean website", "startup hero", "SaaS pricing". These return
  the category average, which is the thing you are leaving. Use them only for "the usual".

Take words from the inventory: the subject's materials, printed things, numbers, places, output. A
bakery's price board, a lab's spec sheet, a ferry timetable or a terminal session is a better query
than its industry.

Name the light you want as well as what you don't: "white page, black type, one red" finds what
"not dark" doesn't. Colours in words are read ("cream", "acid green", "navy"); exact hex is not
searchable yet, so check palettes with `get_design` on the hits.

One intent per search, two to six concrete terms plus filters. A long list of adjectives averages
into nothing.

`section` suits the stock parts of a page (hero, pricing, FAQ, footer). A section the standard list
hasn't got (a lifecycle, an item sheet, an index of packs) is found by words and `styles` alone, with
`kind: 'section'` at most.

## The protocol

1. **The usual** (one search, category words, `kind: 'site'`): view three, write what they share.
2. **Mood** (two or three): from the inventory, different angles: layout, type, imagery, texture.
3. **Sections** (one per claim): `section` set, words for what that section must show and how.
4. **Drift** (two): `similar_designs` on the best one or two; one far search from the subject's world
   or a style it would never pick.
5. **Mine** (one, if the user has saves): same words, `scope: 'mine'`.

That is eight to twelve searches. Run them in parallel when your client allows; they are quick.

**Look at everything you might keep.** `view_design` returns the picture; long sites are tall, so
look at the top for the composition and at `page_sections` for the rest. Judge the section you
searched for, not the sticky header or banner the capture may have caught above it. Reject most hits:
a good run keeps five to eight of thirty to fifty seen.

**At most one specimen per site,** so one site doesn't answer two claims. A site you studied whole
through `page_sections` counts once.

## The specimen sheet

`.just-taste/references.md`, one entry per keeper:

```
48e6… · Rasa · https://rasa.com/
takes:   the oversized serif headline with one line set in the accent colour, left-aligned, ragged
leaves:  the cream ground, the pink, the product mockups
becomes: our two-line claim set in the same register, the second line in the brand's green
```

Name the component precisely enough that someone could point at it on the page from your words. If
`becomes:` can't be filled from the inventory, drop the specimen: it's decoration.

## When results are weak

- **Too few:** drop a filter, or swap words for a style filter.
- **All the same:** change angle (section instead of site, another style), or follow
  `similar_designs` from the odd one out.
- **Off-brief** (dark when you asked for light): put the light you want in the words and add the
  `light` style; reject the rest by eye.
- **Nothing fits after four tries:** keep the best two, say the library is thin here, and lean on the
  inventory. Never present an approximate or empty answer as a match.
- **The same few sites come back for everything:** the library is small for this subject. Skip
  specimens an earlier run for the same owner already used (their notes are in `.just-taste/`), and
  take a different component when one returns.
- **No phone capture** for an item: judge its desktop picture only, and compose your phone layout on
  its own terms.

## What goes wrong (learned from runs of this and similar skills)

- **Searching the category.** It returns the average and the page lands in it. The inventory is the
  source of queries.
- **Keeping by title or tags.** A famous name with a dull page; a perfect tag on a broken capture.
  Only the picture counts.
- **Too many references, nothing taken from each.** Eight vague keepers average back into the usual;
  five precise ones make a page.
- **One distinctive hero, then stock sections.** The commonest failure, even on good sites. Search
  every claim, and carry the idea into pricing, FAQ and footer.
- **Thin pages.** A page that lost its ornaments and gained nothing in their place reads as empty.
  Fill it with scale, full content, real pictures and whole fields of colour, never with new
  ornaments.
- **Copying.** Take an idea, never a section: no layout reproduced whole, no copy, logos,
  illustrations, photographs or marks. If a visitor could mistake your section for the reference,
  mutate further.
