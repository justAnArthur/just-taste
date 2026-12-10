# just-taste

A design reference library that fills itself. An agent pipeline (the Curator) finds websites, captures them in a headless browser, asks a vision model to score them against a written taste rubric and the admins' likes, and then tags, embeds and publishes the good ones. Pages are split into sections such as heroes, pricing tables and footers, so you can browse by section and not only by site.

Anyone can sign in and keep private saves next to the public library. Paste a link to a website, an X post or a Pinterest pin, or drop a screenshot, and it gets tagged and embedded like everything else. Your saves then show up in search and in "more like this".

## Using it from an agent

The library is also a remote MCP server, so Claude and other agents can search it while they design. The skill is the method around it:

1. **Facts and an inventory:** what belongs to this subject and no competitor, and the page as a list of claims.
2. **Research:** first "the usual", the category's average pulled from the library so the page can leave it on purpose. Then searches from the inventory and one per section. The agent looks at every candidate and keeps five to eight, noting what it takes from each and what that becomes on this page.
3. **A direction** that cites those references, with an idea sentence and a competitor test.
4. **A copy deck,** then the build.
5. **A measured check** in a real browser at 1440, 768 and 390 px (`scripts/check.mjs`, no dependencies). It flags the tells of generated pages, and a reference can lift any of them with evidence.
6. **A critique** against the references, kept apart from the maker's reasoning.

### 1. The skill

```bash
npx skills add justAnArthur/just-taste
```

This copies `skills/just-taste` (design from references) and `skills/just-taste-save` (save a link or a screenshot) into your agent. It does not set up the MCP server; do that next. In Claude Code you can install both at once as a plugin instead: `/plugin marketplace add justAnArthur/just-taste`, then `/plugin install just-taste@just-taste`.

### 2. The MCP server

The endpoint is `https://just-taste-three.vercel.app/api/mcp` (Streamable HTTP, MCP 2026-07-28). Your client signs you in with OAuth the first time and asks you to allow `designs:read` (search the library, your saves and collections) and `designs:write` (save new designs).

- **Claude Code:** `claude mcp add --transport http just-taste https://just-taste-three.vercel.app/api/mcp`
- **Cursor:** add to `~/.cursor/mcp.json` (or the project's `.cursor/mcp.json`): `{ "mcpServers": { "just-taste": { "url": "https://just-taste-three.vercel.app/api/mcp" } } }`
- **Gemini CLI:** `gemini extensions install https://github.com/justAnArthur/just-taste`, or add `"just-taste": { "httpUrl": "https://just-taste-three.vercel.app/api/mcp" }` under `mcpServers` in `~/.gemini/settings.json`
- **Any other client:** add a remote MCP server of type HTTP (Streamable HTTP) with that URL; it discovers OAuth from the `401` it gets first.

### Tools

| Tool | What it does |
| --- | --- |
| `search_designs` | Search the library and your saves by words, kind, styles, section, platform and scope (`library`, `mine`, `all`) |
| `similar_designs` | Designs that look like a given one |
| `get_design` | Full metadata of one design: palette, fonts, styles, motion, source and its sections |
| `view_design` | The design as an image, so the model can see it |
| `page_sections` | The sections cut from a site |
| `list_collections` / `get_collection` | Your collections and what is in them |
| `save_design` | Save a URL to your private saves (`designs:write`) |
| `upload_image` | A one-time upload link and a `curl` command to save a local screenshot (`designs:write`) |

### Prior art

The skill was rebuilt after studying the design skills agents use most:
- [taste-skill](https://github.com/Leonxlnx/taste-skill) and its fork [regards-skill](https://github.com/filipwojda/regards-skill): the inventory, the idea and competitor tests, the specimen sheet, a measured browser gate;
- [impeccable](https://github.com/pbakaus/impeccable): named tells, a detector, unanchored critique;
- Anthropic's [frontend-design](https://github.com/anthropics/skills): the subject as the source of aesthetics, the dated clusters;
- Vercel's [web-design-guidelines](https://github.com/vercel-labs/agent-skills): checkable rules;
- [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill): a retrieval contract with abstention.

just-taste's text and scripts are its own. Its difference is that the evidence comes from a judged library of real sites, so a reference can earn back any device the check flags.

## Running it locally

Install with `bun install`, then run `bun dev`. The app starts at http://localhost:3000 on an in-process PGlite database, so no Postgres server is needed. Copy `.env.example` to `.env.local` and set `AI_GATEWAY_API_KEY` before running the Curator with `bun run pipeline:seed`. See [AGENTS.md](AGENTS.md) for every command and [GLOSSARY.md](GLOSSARY.md) for the terms.

## License

MIT
