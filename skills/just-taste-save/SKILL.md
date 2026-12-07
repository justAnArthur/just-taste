---
name: just-taste-save
description: Save a design to the user's private just-taste library. Use when the user says "save this", "add this to my taste library", "keep this as a reference", or shares a website, X post, Pinterest pin or Dribbble shot they like, or a screenshot or image file on disk they want to keep. Needs the just-taste MCP server (save_design, upload_image). Not for saving code, notes or bookmarks unrelated to visual design.
---

# Save to just-taste

Saves are private to the user. They get tagged and embedded like the library, so they show up later in
`search_designs` with `scope: 'mine'` and in `similar_designs`.

1. **Check the tools.** Look for `save_design` and `upload_image` (maybe prefixed, for example
   `mcp__just-taste__save_design`). If they are missing, tell the user to run
   `claude mcp add --transport http just-taste https://just-taste-three.vercel.app/api/mcp` and stop.
2. **A link** (a website, an X post, a Pinterest pin, a Dribbble or Behance shot): call
   `save_design({ url, note })`. Put in `note` why it is worth keeping, in the user's words if they
   gave any ("the pricing table", "colour of the nav").
3. **A file on disk** (a screenshot, an exported image):
   1. Call `upload_image({ filename, note })` with the file's name, extension included.
   2. Run the `curl` command it returns from the folder that holds the file, or replace the path after
      `@` with the file's full path. The link works once and expires after 10 minutes; if it fails
      with 401, ask `upload_image` for a new link.
   3. The answer is `{ "saved": { "id", "title" } }`.
4. **Confirm** in one line with the saved title and id. If the server answers that saving is not
   available yet, tell the user and keep the link or path in your reply so nothing is lost.

Never upload files the user did not point at, and never save private or sensitive images without
asking.
