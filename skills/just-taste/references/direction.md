# The direction

Write `.just-taste/direction.md` after the specimen sheet and before any code. Every line is a
decision, and every decision names its source: a specimen id, the brief, or the brand. Short enough
to re-read before each section you build: you will.

## Template

```markdown
# Direction: <project>

Idea: On this page, <something of the subject> becomes <a device from the references>.
Competitor test: <the nearest competitor or "the usual"> in the same sentence fails because <…>.

## Tokens
ground    #……  <role, where>                       (<id> / brand / subject)
surface   #……  <cards, panels, if any>
ink       #……  running text, full strength
muted     #……  captions and secondary text only
accent    #……  <the one thing it marks, and how rarely> 
accent-ink #…… text on the accent
fields    #…… #……  <whole-section colours, if the direction uses them>

display   <family>, <px at 1440 / at 390>, leading <0.9–1.05>, tracking <-0.02 to -0.04em>, <case>
text      <family>, <17–19px>, leading <1.5>, <60–70 characters>
small     <px>, <where>
space     <scale, e.g. 8 / 16 / 24 / 40 / 64 / 120 / 200>; margins <px>; section gap <px>
radius    <0 or one value>; buttons <flat, square or fully round>

## Page
hero       <composition in one line>                (<id>)
<claim 2>  <composition>                            (<id>)
<claim 3>  <composition, different from its neighbour>  (<id>)
…
footer     <a designed close, not a sitemap>        (<id>)
phone      <how the hero and the densest section recompose at 390px>

## Pictures
<what pictures, from where (project / generated / open collections / drawn), crop, treatment>

## Signature
<the one detail someone would screenshot>                   (<id>)

## Motion
<the one orchestrated moment: trigger, what moves, duration, easing> — or "none, because …"
feedback on controls: <100–200ms, what changes>

## Avoid
- <what "the usual" shared, from step 3>
- <the default this subject pulls toward: e.g. for a dev tool, the dark page with one neon accent>
- <…>

## Exceptions
<rule> — <id>: <what it carries on this page>
```

And `.just-taste/direction.json`, read by `check.mjs`:

```json
{
  "minPictures": 4,
  "allow": [
    { "rule": "mono", "evidence": "48e6…", "why": "the CLI transcript is set as real terminal output" }
  ]
}
```

`minPictures`: how many real pictures (raster or video, at least 160×120) the page must show. Four or
more for persuade and show pages; lower it only when the direction is type and colour on purpose, or
when the product's pictures are its own interface drawn in HTML with its real components, and say
why in `direction.md`. `allow`: the rule ids from [check.md](check.md) this page earns, each with
its evidence: a specimen id, the URL of a site the user named, or `brand` for the brand's own colours
(SKILL.md § Special cases). Add a lift after the check flags the rule, not in advance.

## Worked example (shape only)

> **Brief:** a hosted terminal recorder for developers; the action is "Start recording, free".
> **Inventory:** recordings are plain text, so they're searchable and tiny (40 KB a minute); keystrokes
> keep their real timing; pause and seek; share as a link; the name is a stenography term.
>
> **The usual:** three dev-tool sites, all near-black with a single green accent, a centred headline
> with a gradient word, a fake terminal window with traffic-light dots, a row of three icon cards.
>
> **Idea:** On this page, **a real recording, with its real timing**, becomes **the page's only
> picture, set like a court stenographer's transcript** (the numbered, timestamped columns of `a17e…`).
>
> **Tokens:** ground #f7f6f2 paper (`c02d…`), ink #111214, accent #e4572e on the record button and
> the playhead only; display a condensed grotesk 132px / 0.92 / -0.03em; text 18px / 1.55; one radius,
> 0; buttons square.
>
> **Page:** hero — the transcript fills the right two thirds and plays once, the claim sits in the
> left third (`a17e…`); size — one huge number, "40 KB", on a full field of the accent (`9b31…`);
> sharing — a link card shown at real size beside the chat it lands in; pricing — a plain ledger, two
> columns, tabular figures (`5f0c…`); footer — the last line of the transcript, "session ended".
>
> **Exceptions:** `mono` — `a17e…`: the transcript is real output; `numbering` — `a17e…`: line
> numbers are the transcript's own.
>
> **Avoid:** black page with a neon accent; traffic-light window chrome; icon cards; gradient words.

## Rules of thumb

- One specific thing from each specimen; a direction that copies one reference is not a direction.
- Exact values beat adjectives: "#111214 on #f7f6f2, 132px" beats "dark on warm, big".
- Decide the hero's size first. Generated pages are timid there: the largest type on strong sites is
  around 8vw at desktop, on weak ones around 5vw.
- The brand's colours and faces win over any specimen; the specimens then decide everything else.
