# Critique checklist

Look at what you built, a screenshot at desktop and at phone width, next to the references you kept
(`view_design` them again). Go down the list; write one line per failure and fix the worst first.

## Against the references

- [ ] Put side by side, would someone see the family resemblance you claimed in the art direction?
- [ ] Is the one thing taken from each reference actually there, or did it get averaged away?
- [ ] Do the hex values and fonts match `get_design`'s, or did defaults creep back in (pure #000,
      Inter everywhere, Tailwind's blue-500)?

## Type

- [ ] Is the headline as big as the reference's, measured in pixels, not by feel?
- [ ] Are there at most two families, and a clear scale between sizes (not five sizes 2px apart)?
- [ ] Body text 16–20px, lines 50–75 characters, enough line height.

## Layout and space

- [ ] One alignment system: nothing is centred "just because".
- [ ] Spacing comes from a scale and varies on purpose: tight inside groups, loose between sections.
- [ ] Each section makes one claim; any section without one is cut.
- [ ] Phone width: no horizontal scroll, the headline still lands, tap targets ≥ 44px.

## Colour and detail

- [ ] The accent is rare enough to mean something.
- [ ] Contrast passes WCAG AA for text.
- [ ] No ornaments without a job: stray gradients, glows, badges, divider lines, emoji icons.

## Motion

- [ ] Motion matches the direction: duration, easing and what triggers it.
- [ ] `prefers-reduced-motion` is respected.

## The generic test

- [ ] Cover the logo: could this be any company's page? If yes, the subject's own material (its
      words, numbers, pictures, place) is missing. Put it back before polishing anything else.

After fixing, look again. Two rounds is normal; stop when the page holds up next to the references.
