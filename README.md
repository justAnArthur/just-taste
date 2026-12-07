# just-taste

A design reference library that fills itself. An agent pipeline (the Curator) finds websites, captures them in a headless browser, asks a vision model to score them against a written taste rubric and the admins' likes, and then tags, embeds and publishes the good ones. Pages are split into sections such as heroes, pricing tables and footers, so you can browse by section and not only by site.

Anyone can sign in and keep private saves next to the public library. Paste a link to a website, an X post or a Pinterest pin, or drop a screenshot, and it gets tagged and embedded like everything else. Your saves then show up in search and in "more like this".

## Using it from an agent

The library is also a remote MCP server, so Claude and other agents can search it while they design. A skill teaches the agent when and how to do that:

```bash
npx skills add justAnArthur/just-taste
```

```bash
claude mcp add --transport http just-taste https://just-taste.vercel.app/api/mcp
```

## Running it locally

Install with `bun install`, then run `bun dev`. The app starts at http://localhost:3000 on an in-process PGlite database, so no Postgres server is needed. Copy `.env.example` to `.env.local` and set `AI_GATEWAY_API_KEY` before running the Curator with `bun run pipeline:seed`. See [AGENTS.md](AGENTS.md) for every command and [GLOSSARY.md](GLOSSARY.md) for the terms.

## License

MIT
