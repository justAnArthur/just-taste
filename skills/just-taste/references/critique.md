# Critique

Judge the pictures, not the code: if a problem is visible in a screenshot it is real, whatever the
code says. Use the screenshots `check.mjs` saved in `.just-taste/check/` (full page and first screen at
1440, 768 and 390).

## 1. Keep the judge apart from the maker

The maker grades its intentions, not the page. If your client can run a subagent, give a fresh one
only: the brief's facts, the specimen pictures (`view_design` of each, or their image URLs), "the
usual" in a line, the screenshots, and this file. Not your direction, not your reasoning. Let it
answer before it sees `check.mjs`'s findings, so the measurements don't anchor its eye. If you can't
run one, say "self-critique" in the report and be harder on yourself.

From the second round on, the critic also gets the memory in `.just-taste/critique/`: the previous
rounds' scores and findings (`round-<n>.md`) and `decided.md`, a short list of trade-offs already
settled and why ("the index stays compact: the sheet above it carries the detail"). Not the maker's
reasoning about the page, only what was decided. It starts by marking each earlier finding fixed, not
fixed or made worse, and doesn't reopen a decided trade-off unless the page shows it failing.

## 2. The verdict first

One sentence: **is this page authored for this subject, or could another product use it unchanged?**
Cover the name and the logo. If a competitor's name fits, the inventory never reached the page. That
is the first thing to fix, before any polish.

Then: **does it look like "the usual"** from step 3? Name what it shares with it.

## 3. The score

Score each from 0 to 10, one line of reason each:

| Axis | Weight | Asks |
| --- | --- | --- |
| Design | 40% | Hierarchy, type, space, colour, the quality of each section, the phone layout. |
| Usability | 25% | Is the first question answered at first glance? Can you act? Can you read everything? |
| Originality | 25% | Is the idea from the subject? Would you remember this page tomorrow? |
| Content | 10% | Full, specific, true, nothing invented, nothing missing. |

Caps (the lower wins):

- Any `FAIL` left from `check.mjs`: overall at most 6.
- A tell from [tells.md](tells.md) visible and not earned: overall at most 6.5. Visible: in a
  screenshot, someone who knows the tells list names it within five seconds. Earned: a specimen's
  `takes:` line names it and the page uses it for information. A lift in `direction.json` is the
  maker's claim; it silences the check, not the critic.
- Fewer real pictures than `minPictures`: design at most 6.5.
- A distinctive hero followed by stock sections: originality at most 6.
- Anything covering a headline, or text you can't read: usability at most 5.
- Invented proof (customers, quotes, numbers), or an action that goes nowhere without being marked:
  content at most 3.
- Sample content that contradicts itself (a pass mark on a failing line, a count that differs
  between two sections): content at most 5.

List every cap with *applied* or *not applied* and the one-line reason, so two critics apply them
the same way.

Below 7 overall is not done. 8 is a page someone would show a colleague.

## 4. The reference pass

`view_design` each specimen next to the section that drew on it:

- **Taken?** Is the named thing there, at the original's quality, or did it get averaged away (the
  scale shrunk, the colour softened, the crop centred)?
- **Copied?** Could a visitor mistake the section for the original? Then mutate further: change the
  scale, the material, the arrangement, keep the idea.
- **Exact?** Do the hex values, faces and sizes match `direction.md`, or did defaults creep back
  (#000, Inter everywhere, Tailwind's blue, a 1200 px box around everything)?

## 5. What to look at, in order

1. The first screen at 1440 and 390: is the biggest thing the most important? Is it big enough? Is the
   action visible?
2. Each section's composition against its neighbours: two alike in a row?
3. The phone layout of the densest section.
4. Type: sizes, leading, line length, widows in headings, faces actually loaded.
5. Colour: proportions, contrast, the accent's rarity.
6. Details: alignment, the gaps, focus states, the footer.

## 6. Fix

Write the findings as a list, worst first, each one concrete ("hero headline is 64 px at 1440; the
direction says 128"), and save the round as `.just-taste/critique/round-<n>.md` with its scores. Fix
the top three, add anything you traded off on purpose to `decided.md`, run `check.mjs` again (read
its CHANGED lines), look again.

## 7. When to stop

- **Done:** overall 8 or more with no cap applied.
- **Three rounds:** stop and report the score range and what still falls short.
- **A plateau:** the design score rose less than 0.3 over the last two rounds. Fresh critics vary by
  about ±0.2, so a page that stopped moving looks like noise. If the top finding is structural, and
  two critics named it (one section template repeated, the stock run after the hero, no idea below
  the fold), go back to step 4 once: a new composition from the specimens, then up to three new
  rounds. Otherwise stop and report.
- **Contradictions:** when two rounds ask for opposite things, decide once, write it in `decided.md`,
  and stop chasing it.
