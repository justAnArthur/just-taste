---
name: just-taste
description: Design from real references instead of defaults. Searches the just-taste library (curated websites cut into sections such as heroes, pricing, footers, plus the user's own saved designs), looks at the best matches and writes an art direction grounded in them before building. Use it whenever you design, redesign, restyle or polish a landing page, marketing site, portfolio, product page, section or other visual UI; when the user wants design references, inspiration or a moodboard; when they say "make it look like…", "make it prettier" or that a page looks generic or AI-made; or when they mention their just-taste saves or collections. Not for backend work, data plumbing, or dashboards and admin screens where no visual design was asked for. Needs the just-taste MCP server (search_designs, view_design…); without it the skill still runs, without references.
---

# just-taste

Ask a model to "make it look good" and it returns the average of everything it has seen. This skill
replaces that average with decisions taken from real, good designs: you search the just-taste library,
look at the pictures yourself, and let what you saw set the palette, type, layout and motion. Every
choice in the result should trace back to a reference id or to the brief.

## The run

### 1. Check the tools

Look for the just-taste tools: `search_designs`, `similar_designs`, `view_design`, `get_design`,
`page_sections`, `list_collections`, `get_collection`, `save_design`, `upload_image` (your client may
prefix them, for example `mcp__just-taste__search_designs`).

If they are missing, tell the user once, then carry on:

```bash
claude mcp add --transport http just-taste https://just-taste-three.vercel.app/api/mcp
```

Other clients: add `https://just-taste-three.vercel.app/api/mcp` as a remote (Streamable HTTP) MCP server; it
signs in with OAuth on first use.

**No-library mode.** Without the tools, skip steps 2 and 3. Ask the user for two or three sites or
screenshots they like, or name references you know well, and say in your summary that the direction
was not checked against the library.

If the user mentions a collection or "my saves", start with `list_collections` / `get_collection`, or
search with `scope: 'mine'`.

### 2. Turn the brief into searches

Read the brief and the project first: what it is, for whom, the one action the page must earn, the
stack, any existing brand. Then run **2–4 searches from different angles**, not one broad one:

- **By style**: `styles: ['editorial', 'light']`, `kind: 'site'`, for the overall feel.
- **By section**: one per section you must build that matters most, `section: 'hero'` or `'pricing'`
  with words for what it must do.
- **By words**: concrete visual language, "oversized serif headline on cream", "dense mono spec
  table", "full-bleed product photo with tiny caption". Not the category ("SaaS landing page").
- **From a hit you like**: `similar_designs` on the best one or two.

Search tactics, filters and what to do with weak results: [references/search.md](references/search.md).

### 3. Look before you choose

`view_design` the best **3–6** results. Never pick a reference from its title or tags: they describe
the subject, not the quality. For each one you keep, note in one line the single thing you take from
it ("the 2-column hero with the headline bleeding off the left edge", "the warm grey + one orange").
Drop the rest. Use `get_design` on the keepers for exact hex values and font names, and
`page_sections` when a site's whole page rhythm is worth studying.

### 4. Write the art direction

Before any code, write a short art direction, 10–20 lines, citing reference ids:

- **Palette**: 3–5 colours with hex and roles, from `get_design` or the brand.
- **Type**: families, the scale (how big is the headline, really), weights, case, tracking.
- **Layout**: grid, density, alignment, whitespace, section order and what each section claims.
- **Imagery and detail**: what pictures exist or will be made; borders, textures, numbers.
- **Motion**: what moves, when, how fast; or "none" on purpose.
- **Avoid**: the defaults this page would drift into.

Template and a worked example: [references/art-direction.md](references/art-direction.md). Show it to
the user in a few lines; continue unless they object.

### 5. Build, then compare and iterate

Build it in the project's stack. Then look at the result (a screenshot, or the running page) next to
the references you kept, and go through [references/critique.md](references/critique.md). Fix the
biggest gap first: usually scale, spacing or a colour that drifted to a default. Look again. Two
rounds is normal; stop when it holds up next to the references.

### 6. Offer to save

When the user liked a reference or pointed you at a site along the way, offer once to keep it:
`save_design({ url, note })`. For a local screenshot use `upload_image` and run its curl command (see
the `just-taste-save` skill). If saving answers that it is not available yet, say so and move on.

## Report

End with: the references used (ids and titles), the art direction in brief, what you built, and what
you would push further with more time.
