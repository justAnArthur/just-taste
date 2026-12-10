# Pictures

Agents skip pictures when nothing makes them use them, and a page of type and grey boxes loses to a
busier page with real pictures nearly every time. `check.mjs` counts real pictures against
`minPictures` in `direction.json` (four by default).

## 1. Where they come from, in order

1. **The project's own:** product screenshots, the real interface, photos of the place, the team, the
   work. Ask for them if the brief implies they exist.
2. **The product itself, live:** for software, a real interface fragment built in HTML (a real query,
   a real result, a real recording) beats a screenshot and beats any illustration. Mark its root with
   `data-ui` so `check.mjs` judges it as interface, not as page design.
3. **Generated,** if you have an image tool: of the subject's world, in one consistent treatment.
   Never fake people presented as customers or staff.
4. **Real pictures of the subject's world from open collections:** its city, materials, tools, history.
   Search them with the bundled script (Openverse and Wikimedia Commons, licences that allow
   commercial use only):

   ```bash
   node <skill>/scripts/assets.mjs "<query from the inventory>"         # list candidates
   node <skill>/scripts/assets.mjs --get <ref>                         # download into ./assets, record credit
   node <skill>/scripts/assets.mjs --credits                           # print the credit lines
   ```

   A found picture shows the world around the client; never present it as the client's own product,
   room, dish, person or work.
5. **Drawn from the subject itself** in SVG or canvas: a diagram of how it really works, its real data
   plotted, its object in section. Drawings don't count toward `minPictures`.
6. **Type and colour alone,** when the direction is typographic on purpose (say so in `direction.md`
   and lower `minPictures`).

Never use a picture, logo, illustration or screenshot from a reference.

## 2. Credits

Every found picture is downloaded into the project (no hotlinking), credited on the page (a credits
line in the footer or a caption: title, author, licence, source) and listed in the report.
`assets.mjs` writes `assets/credits.json` as it downloads; `--credits` prints the lines.

## 3. Treatment

- **One dominant picture beats six small ones.** Same crop ratios and the same treatment across the
  page; square corners unless the direction says otherwise.
- **Crop with intent:** tight on the detail that carries the claim, or wide on the place. Let pictures
  run off the edge.
- **Nothing lies on top of a headline.** Text over a photo only with a real scrim, and never the main
  claim.
- **Real dimensions:** `width`/`height` on every `img`, lazy-load below the first screen, modern
  formats (AVIF/WebP), `alt` that says what the picture shows.
- **Video:** muted, inline, looping only if short; a poster frame; paused under
  `prefers-reduced-motion`; controls for anything over five seconds.

## 4. Interface fragments

For software, show the product as itself:

- Real content, at real density: a real file name, a real query, a real number, not "Lorem" or grey
  bars.
- At real size, or cropped, not shrunk into an unreadable thumbnail in a fake browser frame with
  traffic-light dots.
- One fragment per claim, each showing the one thing the claim says.
