// Turns the measurements of one width into findings. Every id here is explained in references/check.md.

/** Rules a specimen can lift (direction.json `allow`). Everything else is about reading and use, and stays. */
export const LIFTABLE = new Set([
  'eyebrow',
  'micro-label',
  'mono',
  'numbering',
  'hairline',
  'outlined-box',
  'gradient',
  'gradient-text',
  'glass',
  'shadow',
  'card-row',
  'icon-cards',
  'accent-word',
  'centred',
  'palette-warm-editorial',
  'palette-violet',
  'palette-night-neon',
  'timid-hero',
  'few-pictures',
  'empty-screens',
  'size-steps',
  'font-count',
])

const inRange = (value, [low, high]) => value >= low && value <= high

/** @returns {{ id: string, level: 'FAIL' | 'WARN', detail: string, fix: string }[]} */
export function findings(m, { minPictures = 4 } = {}) {
  const out = []
  const add = (id, level, detail, fix) => out.push({ id, level, detail, fix })
  const desktop = m.width >= 1100
  const phone = m.width < 600

  // Reading and use: never lifted.
  if (m.longHeadlines.length)
    add('headline-lines', 'FAIL', m.longHeadlines.slice(0, 3).join('; '), 'Cut words, then widen the column; shrink the type last (copy.md §2).')
  if (m.overflow > 1) add('overflow', 'FAIL', `${m.overflow}px wider than the screen: ${m.culprits.join(', ')}`, 'Find the element that pokes out; no fixed widths wider than the viewport.')
  if (m.spills?.length) add('text-spill', 'FAIL', m.spills.slice(0, 3).join('; '), 'The text runs out of its own box into the next one: let it wrap, give the column room, or shorten it.')
  if (m.deadActions?.length) add('dead-action', 'WARN', m.deadActions.map(a => `"${a}"`).join(', '), 'Every link goes somewhere real; an action with no destination yet is marked and listed in the report (copy.md §5).')
  if (m.covered?.length) add('covered-text', 'FAIL', m.covered.slice(0, 3).join('; '), 'Something sits on top of this text while scrolling; move it or give the text its own space.')
  if (m.broken.length) add('broken-images', 'FAIL', m.broken.join(', '), 'Fix the paths, or download the picture into the project.')
  if (m.placeholder.length) add('placeholder', 'FAIL', m.placeholder.join(', '), 'Write the real content, or a marked sample listed in the report (copy.md §5).')
  if (m.bodySize !== null && m.bodySize < 15) add('body-size', 'FAIL', `running text at ${m.bodySize}px`, 'Running text 16–20px.')
  else if (desktop && m.bodySize !== null && m.bodySize < 16) add('body-size', 'WARN', `running text at ${m.bodySize}px`, 'Running text 16–20px on desktop.')
  if (m.worstContrast !== null && m.worstContrast < 3)
    add('contrast', 'FAIL', `${m.lowContrastCount} text blocks below AA, worst ${m.worstContrast}:1 ("${m.lowContrast[0]?.text}")`, 'Text at least 4.5:1, large text 3:1.')
  else if (m.lowContrastCount) add('contrast', 'WARN', `${m.lowContrastCount} text blocks below AA, worst ${m.worstContrast}:1 ("${m.lowContrast[0]?.text}")`, 'Text at least 4.5:1, large text 3:1.')
  if (m.tinyText >= 3) add('tiny-text', 'WARN', `${m.tinyText} text blocks under 12px`, 'Small text 13–15px; nothing under 12.')
  if (m.leading !== null && m.leading < 1.3) add('leading', 'WARN', `running text leading ${m.leading}`, 'Leading 1.45–1.6 for running text.')
  if (m.lineLength !== null && m.lineLength > 90 && !phone) add('line-length', 'WARN', `about ${m.lineLength} characters a line`, 'Measure 45–75 characters: max-width around 62ch.')
  if (m.failedFonts.length) add('font-failed', 'WARN', m.failedFonts.join(', '), 'A font face failed to load; the page is set in a fallback.')
  if (phone && m.smallTargets > 2) add('tap-targets', 'WARN', `${m.smallTargets} controls under 24px with another within 8px`, 'Tap targets 44px on a phone, at least 24px with space around.')
  if (m.animated && !m.reducedMotion) add('reduced-motion', 'WARN', 'animations with no prefers-reduced-motion rule', 'Give every animation a reduced-motion state (craft.md §5).')
  if (m.consoleErrors?.length) add('script-error', 'WARN', m.consoleErrors.slice(0, 2).join(' | '), 'Fix the script errors; a broken script can hide content.')

  // Hierarchy and fullness: liftable with evidence.
  if (desktop && m.largestFirstVw < 4.5 && !m.heroPicture)
    add('timid-hero', 'WARN', `largest type on the first screen is ${m.largestFirst}px (${m.largestFirstVw}vw) and no picture leads`, 'Display type 7–10vw for a type-led hero (craft.md §1), or let a picture lead.')
  if (m.familyCount > 3) add('font-count', 'FAIL', m.families.join(', '), 'One family, two at most.')
  else if (m.familyCount === 3) add('font-count', 'WARN', m.families.join(', '), 'One family, two at most.')
  if (m.sizeSteps > 8) add('size-steps', 'WARN', `${m.sizeSteps} text sizes in use`, 'Two or three sizes do the work; five is the ceiling.')
  if (desktop && m.pictures < minPictures)
    add('few-pictures', 'FAIL', `${m.pictures} real pictures, direction asks for ${minPictures}`, 'Real pictures: the project’s, generated, or from open collections (imagery.md).')
  if (desktop && m.emptyScreens >= 2) add('empty-screens', 'WARN', `${m.emptyScreens} screens mostly empty (under 15% filled)`, 'Fill with scale, full content or a field of colour, not ornaments.')

  // Devices: liftable with evidence.
  if (m.eyebrows.length) add('eyebrow', m.eyebrows.length >= 2 ? 'FAIL' : 'WARN', m.eyebrows.slice(0, 4).map(e => `"${e}"`).join(', '), 'Put it in the heading or the sentence, or drop it.')
  if (m.microLabels >= 3) add('micro-label', 'WARN', `${m.microLabels} tiny tracked uppercase labels: ${m.microSamples.join(', ')}`, 'Sentence case at a readable size.')
  if (m.monoShare >= 3) add('mono', 'WARN', `${m.monoShare}% of text in a monospace outside code: ${m.monoSamples.join(', ')}`, 'The text face; tabular figures where numbers align.')
  if (m.numbering.length >= 2) add('numbering', 'WARN', m.numbering.slice(0, 4).join(', '), 'Order by position and size; a real <ol> where order matters.')
  if (m.hairlines >= 3) add('hairline', 'WARN', `${m.hairlines} hairline rules`, 'Space, a tone step or a change of scale.')
  if (m.outlined >= 3) add('outlined-box', 'WARN', `${m.outlined} boxes outlined in 1px`, 'A tone step between surfaces instead of outlines.')
  if (m.gradients >= 1) add('gradient', 'WARN', `${m.gradients} gradient backgrounds`, 'Flat colour or a real picture.')
  if (m.gradientText >= 1) add('gradient-text', 'FAIL', `${m.gradientText} gradient-filled text`, 'One colour for type.')
  if (m.glass >= 2) add('glass', 'WARN', `${m.glass} frosted-glass surfaces`, 'Solid surfaces; a plain navigation bar.')
  if (m.shadows >= 3) add('shadow', 'WARN', `${m.shadows} boxes with soft shadows`, 'A tone step between surfaces; shadow only what floats.')
  if (m.iconCards >= 1) add('icon-cards', 'FAIL', `${m.iconCards} rows of icon-topped cards`, 'A composed section from the direction.')
  else if (m.cardRows >= 2) add('card-row', 'WARN', `${m.cardRows} rows of identical cards`, 'Vary the composition; cards only for real objects of one kind.')
  if (m.accentWords >= 1) add('accent-word', 'WARN', `${m.accentWords} headlines with one word styled apart`, 'One face, one colour; let the words carry the emphasis.')
  if (m.emoji >= 1) add('emoji', 'WARN', `${m.emoji} text blocks with emoji`, 'Real icons, or none.')
  if (!phone && m.centredShare > 70) add('centred', 'WARN', `${m.centredShare}% of text centred`, 'Left-aligned by default; centre one moment.')

  // Palettes generated pages default to.
  const ground = m.grounds[m.grounds.length - 1]
  const grounds = m.grounds
  const accents = m.accents
  const cream = ([h, s, l]) => inRange(h, [22, 62]) && s >= 0.15 && inRange(l, [0.86, 0.985])
  const terracotta = ([h, s, l]) => inRange(h, [5, 32]) && inRange(s, [0.38, 0.88]) && inRange(l, [0.38, 0.72])
  const violet = ([h, s, l]) => inRange(h, [244, 296]) && s >= 0.42 && inRange(l, [0.3, 0.8])
  const neon = ([, s, l]) => s >= 0.7 && inRange(l, [0.4, 0.7])
  if (grounds.some(cream) && accents.some(terracotta)) add('palette-warm-editorial', 'WARN', 'cream ground with a terracotta accent', 'Colours from the subject and the specimens (tells.md).')
  if (accents.some(violet) || grounds.filter(violet).length) add('palette-violet', 'WARN', 'violet or indigo fields or actions', 'Colours from the subject and the specimens (tells.md).')
  if (ground && ground[2] < 0.09 && accents.length && accents.every(neon) && new Set(accents.map(([h]) => Math.round(h / 20))).size === 1)
    add('palette-night-neon', 'WARN', 'near-black ground with a single neon accent', 'Colours from the subject and the specimens (tells.md).')

  return out
}
