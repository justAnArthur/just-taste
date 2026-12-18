// What check.mjs measures inside the page. Both functions run in the browser (serialised with toString), so they
// use only DOM APIs and nothing from this module's scope.

/** The whole page, measured once it has been scrolled through and is back at the top, at the device's width. */
export function measurePage(deviceWidth) {
  // The device's width, not innerWidth: on a phone, Chrome widens the layout viewport to fit a page that overflows.
  const vw = deviceWidth ?? innerWidth
  const vh = innerHeight
  const exempt = el => !!el.closest('pre, code, kbd, samp, table, form, [data-ui], svg, math')
  const chrome = el => !!el.closest('nav, header, footer, [role="navigation"], [role="banner"], [role="contentinfo"]')
  const visible = el => {
    const style = getComputedStyle(el)
    if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) < 0.05) return false
    // Inside a closed <details> or a content-visibility: hidden box, an element keeps a box but isn't shown.
    if (el.checkVisibility && !el.checkVisibility()) return false
    const r = el.getBoundingClientRect()
    return r.width > 1 && r.height > 1
  }
  const describe = el => {
    const id = el.id ? `#${el.id}` : ''
    const cls = typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}` : ''
    const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)
    return `${el.tagName.toLowerCase()}${id}${cls}${text ? ` "${text}"` : ''}`
  }

  // Colours through a 1px canvas, so any CSS colour (oklch, named, color-mix) reads as rgba.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const rgba = colour => {
    if (!colour || colour === 'transparent') return [0, 0, 0, 0]
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = '#000'
    ctx.fillStyle = colour
    ctx.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
    return [r, g, b, a / 255]
  }
  const luminance = ([r, g, b]) => {
    const c = [r, g, b].map(v => {
      v /= 255
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const ratio = (a, b) => {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
    return (x + 0.05) / (y + 0.05)
  }
  const hsl = ([r, g, b]) => {
    r /= 255
    g /= 255
    b /= 255
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const l = (max + min) / 2
    if (max === min) return [0, 0, l]
    const d = max - min
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    return [h * 60, s, l]
  }
  /** The colour behind an element: the first opaque background up the tree; null over a picture or gradient. */
  const backdrop = el => {
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.backgroundImage !== 'none') return null
      if (node.matches('img, video, canvas, picture')) return null
      const colour = rgba(style.backgroundColor)
      if (colour[3] > 0.9) return colour
    }
    return rgba(getComputedStyle(document.documentElement).backgroundColor)[3] > 0.9
      ? rgba(getComputedStyle(document.documentElement).backgroundColor)
      : [255, 255, 255, 1]
  }

  // Monospace by measurement: in a monospace face "iiiiiiii" is as wide as "WWWWWWWW".
  const monoCache = new Map()
  const isMono = style => {
    const key = `${style.fontStyle} ${style.fontWeight} 20px ${style.fontFamily}`
    if (!monoCache.has(key)) {
      ctx.font = key
      monoCache.set(key, Math.abs(ctx.measureText('iiiiiiii').width - ctx.measureText('WWWWWWWW').width) < 1)
    }
    return monoCache.get(key)
  }

  // Text blocks: elements that hold text of their own.
  const blocks = []
  for (const el of document.body.querySelectorAll('*')) {
    if (el.matches('script, style, noscript, template, svg *, option')) continue
    let own = ''
    for (const node of el.childNodes) if (node.nodeType === 3) own += node.textContent
    own = own.replace(/\s+/g, ' ').trim()
    if (!own || !visible(el)) continue
    const style = getComputedStyle(el)
    const rect = el.getBoundingClientRect()
    blocks.push({
      el,
      text: own,
      full: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
      size: parseFloat(style.fontSize),
      family: style.fontFamily.split(',')[0].replace(/["']/g, '').trim(),
      style,
      rect: { x: rect.left + scrollX, y: rect.top + scrollY, w: rect.width, h: rect.height },
    })
  }
  const chars = blocks.reduce((sum, block) => sum + block.text.length, 0) || 1

  // Running text: the size most characters are set in, among paragraphs and list items.
  const runningBlocks = blocks.filter(b => b.el.matches('p, li, dd, blockquote, td') && b.text.length >= 40 && !exempt(b.el))
  // Paragraphs decide the running size when there are enough of them; lists in tiles are often set smaller on purpose.
  const paragraphs = runningBlocks.filter(b => b.el.matches('p, blockquote, dd'))
  const sizing = paragraphs.reduce((sum, b) => sum + b.text.length, 0) >= 400 ? paragraphs : runningBlocks
  const bySize = new Map()
  for (const b of sizing) bySize.set(Math.round(b.size), (bySize.get(Math.round(b.size)) ?? 0) + b.text.length)
  const bodySize = [...bySize.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  const bodyBlocks = sizing.filter(b => Math.round(b.size) === bodySize)
  const leading = bodyBlocks.length
    ? bodyBlocks.map(b => (b.style.lineHeight === 'normal' ? 1.2 : parseFloat(b.style.lineHeight) / b.size)).sort((a, b) => a - b)[Math.floor(bodyBlocks.length / 2)]
    : null
  const lineCount = el => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const size = parseFloat(getComputedStyle(el).fontSize)
    const tops = []
    for (const r of range.getClientRects()) {
      if (r.width < 2 || r.height < size * 0.5) continue
      const mid = r.top + r.height / 2
      if (!tops.some(t => Math.abs(t - mid) < size * 0.55)) tops.push(mid)
    }
    return tops.length
  }
  const lineLength = bodyBlocks.length
    ? Math.round(
        bodyBlocks
          .slice(0, 30)
          .map(b => b.full.length / Math.max(1, lineCount(b.el)))
          .filter(n => n > 0)
          .sort((a, b) => a - b)[Math.floor(Math.min(30, bodyBlocks.length) / 2)] ?? 0,
      )
    : null

  // Headings: real headings, and the largest line on the first screen whatever its tag.
  const firstScreen = blocks.filter(b => b.rect.y < vh && b.rect.y + b.rect.h > 0)
  const heroLine = firstScreen.filter(b => !chrome(b.el)).sort((a, b) => b.size - a.size)[0] ?? null
  const largestFirst = heroLine?.size ?? 0
  const headingEls = new Set([...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter(visible))
  if (heroLine) headingEls.add(heroLine.el.closest('h1, h2, h3, h4, h5, h6, p, div') ?? heroLine.el)
  const headings = [...headingEls]
    .filter(el => !chrome(el) && (el.textContent ?? '').trim())
    .map(el => ({ el, size: parseFloat(getComputedStyle(el).fontSize), lines: lineCount(el), text: (el.textContent ?? '').replace(/\s+/g, ' ').trim() }))
  const longHeadlines = headings
    .filter(h => h.size >= (vw < 600 ? 22 : Math.max(26, vw * 0.019)) && h.lines > 2)
    .map(h => `${h.lines} lines at ${Math.round(h.size)}px: "${h.text.slice(0, 50)}"`)

  // Families by share of characters, outside code.
  const families = new Map()
  for (const b of blocks) if (!exempt(b.el)) families.set(b.family, (families.get(b.family) ?? 0) + b.text.length)
  const familyShares = [...families.entries()].map(([family, n]) => [family, n / chars]).filter(([, share]) => share >= 0.02)
  const sizes = new Map()
  for (const b of blocks) sizes.set(Math.round(b.size), (sizes.get(Math.round(b.size)) ?? 0) + b.text.length)
  const sizeSteps = [...sizes.entries()].filter(([, n]) => n / chars >= 0.01).length
  const failedFonts = [...document.fonts].filter(face => face.status === 'error').map(face => face.family.replace(/["']/g, ''))

  // Devices generated pages lean on.
  const mono = blocks.filter(b => !exempt(b.el) && b.text.length >= 2 && isMono(b.style))
  const monoShare = mono.reduce((sum, b) => sum + b.text.length, 0) / chars
  const microLabels = blocks.filter(
    b =>
      !exempt(b.el) &&
      !b.el.closest('nav, button, a, [role="button"]') &&
      b.size <= 14 &&
      b.text.length >= 2 &&
      /[A-Za-z]/.test(b.text) &&
      (b.style.textTransform === 'uppercase' || b.text === b.text.toUpperCase()) &&
      parseFloat(b.style.letterSpacing || '0') / b.size >= 0.05,
  )
  const eyebrows = []
  for (const h of headings.filter(h => h.size >= 24)) {
    const hr = h.el.getBoundingClientRect()
    const above = blocks.find(b => {
      if (b.el === h.el || h.el.contains(b.el) || b.el.contains(h.el) || chrome(b.el)) return false
      const r = b.el.getBoundingClientRect()
      const gap = hr.top - r.bottom
      return (
        gap >= -2 &&
        gap <= Math.min(140, Math.max(72, h.size * 1.1)) &&
        r.left < hr.right &&
        r.right > hr.left &&
        b.size <= Math.min(18, h.size * 0.5) &&
        b.full.length >= 2 &&
        b.full.length <= 44 &&
        !b.el.matches('a, button')
      )
    })
    if (above) eyebrows.push(above.full)
  }
  const numbering = blocks.filter(b => !exempt(b.el) && /^(\(?#?0\d{1,2}\)?[.:/)\]]?|\[0\d\]|(step|phase|no\.?)\s*0?\d{1,2})$/i.test(b.full) && b.full.length <= 12)

  const all = [...document.body.querySelectorAll('*')].filter(el => !el.matches('script, style, svg *'))
  let hairlines = 0
  let outlined = 0
  let gradients = 0
  let gradientText = 0
  let glass = 0
  let shadows = 0
  const accentHues = []
  const grounds = []
  for (const el of all) {
    if (!visible(el)) continue
    const style = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    const inExempt = exempt(el)
    const thin = side => {
      const w = parseFloat(style[`border${side}Width`])
      return w > 0 && w <= 1.5 && style[`border${side}Style`] !== 'none' && rgba(style[`border${side}Color`])[3] > 0.1
    }
    const sides = ['Top', 'Right', 'Bottom', 'Left'].filter(thin)
    if (!inExempt) {
      if (sides.length === 4 && r.width >= 150 && r.height >= 80) outlined++
      else if ((sides.includes('Top') || sides.includes('Bottom')) && r.width >= 240) hairlines++
      else if (r.height <= 1.5 && r.width >= 160 && rgba(style.backgroundColor)[3] > 0.1) hairlines++
    }
    if (style.backgroundImage.includes('gradient')) {
      if (style.webkitBackgroundClip === 'text' || style.backgroundClip === 'text') gradientText++
      else if (r.width * r.height >= vw * vh * 0.02) {
        const stops = (style.backgroundImage.match(/rgba?\([^)]+\)|#[0-9a-f]{3,8}/gi) ?? []).map(rgba)
        const neutral = stops.every(([red, green, blue]) => Math.max(red, green, blue) - Math.min(red, green, blue) <= 14)
        if (!neutral) gradients++
      }
    }
    if (style.backdropFilter && style.backdropFilter !== 'none') glass++
    if (style.boxShadow !== 'none' && r.width >= 120 && r.height >= 80 && !inExempt) {
      const blur = Math.max(...(style.boxShadow.match(/(\d+(\.\d+)?)px/g) ?? ['0']).map(parseFloat).slice(2, 3), 0)
      if (blur >= 8) shadows++
    }
    const bg = rgba(style.backgroundColor)
    if (bg[3] > 0.9 && r.width * r.height >= vw * vh * 0.25) grounds.push(hsl(bg))
    if (bg[3] > 0.9 && el.matches('a, button, [role="button"]') && r.height >= 28) accentHues.push(hsl(bg))
    // A gradient action or a large gradient field counts by its colour stops.
    if (style.backgroundImage.includes('gradient') && (el.matches('a, button, [role="button"]') || r.width * r.height >= vw * vh * 0.05))
      for (const stop of (style.backgroundImage.match(/rgba?\([^)]+\)|#[0-9a-f]{3,8}/gi) ?? []).map(rgba)) if (stop[3] > 0.5) accentHues.push(hsl(stop))
  }
  const rootBg = rgba(getComputedStyle(document.body).backgroundColor)[3] > 0.9 ? rgba(getComputedStyle(document.body).backgroundColor) : rgba(getComputedStyle(document.documentElement).backgroundColor)
  grounds.push(hsl(rootBg[3] > 0.9 ? rootBg : [255, 255, 255, 1]))

  // Rows of three or more same-width filled boxes; icon cards if each opens with a small icon.
  let cardRows = 0
  let iconCards = 0
  for (const parent of all) {
    const kids = [...parent.children].filter(visible)
    if (kids.length < 3) continue
    const boxed = kids.filter(kid => {
      const s = getComputedStyle(kid)
      const r = kid.getBoundingClientRect()
      return (
        r.width >= 150 &&
        r.height >= 90 &&
        (rgba(s.backgroundColor)[3] > 0.05 || parseFloat(s.borderTopWidth) > 0 || s.boxShadow !== 'none')
      )
    })
    if (boxed.length < 3) continue
    const widths = boxed.map(kid => kid.getBoundingClientRect().width)
    // A grid of tiles reads as rows of cards whatever draws the tiles (fills, borders, or a ground showing through
    // the gaps), so every row of three or more same-width boxes counts.
    const rows = new Map()
    for (const kid of boxed) {
      const top = Math.round(kid.getBoundingClientRect().top / 4)
      rows.set(top, (rows.get(top) ?? 0) + 1)
    }
    const fullRows = [...rows.values()].filter(n => n >= 3).length
    if (fullRows && widths.every(w => Math.abs(w - widths[0]) <= 3) && !exempt(parent)) {
      cardRows += fullRows
      const iconFirst = boxed.filter(kid => {
        const media = kid.querySelector('svg, img, i, [class*="icon" i]')
        if (!media) return false
        const r = media.getBoundingClientRect()
        return r.height <= 64 && r.top - kid.getBoundingClientRect().top < 80
      })
      if (iconFirst.length >= 3) iconCards++
    }
  }

  // A word in a headline set apart by colour, italics or another face.
  let accentWords = 0
  for (const h of headings.filter(h => h.size >= 28)) {
    const parent = getComputedStyle(h.el)
    for (const kid of h.el.querySelectorAll('span, em, i, strong, b, mark, u')) {
      const s = getComputedStyle(kid)
      if (!(kid.textContent ?? '').trim()) continue
      if (s.color !== parent.color || s.fontStyle !== parent.fontStyle || s.fontFamily !== parent.fontFamily || s.backgroundImage.includes('gradient')) {
        accentWords++
        break
      }
    }
  }

  const emoji = blocks.filter(b => /\p{Emoji_Presentation}|[\u{1F300}-\u{1FAFF}]/u.test(b.text) && !exempt(b.el)).length
  const centred = blocks.filter(b => b.text.length >= 20 && b.style.textAlign === 'center' && !chrome(b.el)).reduce((sum, b) => sum + b.text.length, 0)
  const longText = blocks.filter(b => b.text.length >= 20 && !chrome(b.el)).reduce((sum, b) => sum + b.text.length, 0) || 1

  // Contrast of text on a known flat backdrop.
  const lowContrast = []
  for (const b of blocks) {
    if (b.text.length < 3 || b.el.closest('[aria-hidden="true"]') || exempt(b.el)) continue
    const fg = rgba(b.style.color)
    if (fg[3] < 0.5) continue
    const bg = backdrop(b.el)
    if (!bg) continue
    const large = b.size >= 24 || (b.size >= 18.66 && Number(b.style.fontWeight) >= 700)
    const value = ratio(fg, bg)
    if (value < (large ? 3 : 4.5)) lowContrast.push({ value: Math.round(value * 100) / 100, large, text: b.text.slice(0, 40) })
  }

  // Pictures: rasters, video and background images big enough to count.
  let pictures = 0
  const broken = []
  for (const el of document.querySelectorAll('img, video, picture, canvas, [style*="background"], div, section, figure, a, span')) {
    const r = el.getBoundingClientRect()
    if (r.width < 160 || r.height < 120) {
      if (el.tagName === 'IMG' && el.complete && el.naturalWidth === 0 && el.getAttribute('src')) broken.push(el.getAttribute('src'))
      continue
    }
    if (el.tagName === 'IMG') {
      if (el.complete && el.naturalWidth === 0) broken.push(el.getAttribute('src') ?? '')
      else if (!/\.svg(\?|$)/i.test(el.currentSrc || el.src)) pictures++
    } else if (el.tagName === 'VIDEO') pictures++
    else if (el.tagName !== 'PICTURE' && el.tagName !== 'CANVAS' && /url\(/.test(getComputedStyle(el).backgroundImage) && !/\.svg/i.test(getComputedStyle(el).backgroundImage)) pictures++
  }
  const heroPicture = [...document.querySelectorAll('img, video')].some(el => {
    const r = el.getBoundingClientRect()
    return r.top < vh && r.width * Math.min(r.height, vh - Math.max(r.top, 0)) >= vw * vh * 0.25
  })

  // Small tap targets (phone widths only matter; the caller decides).
  // Small tap targets, by WCAG 2.2's minimum: under 24px and crowded (another target within 8px). Links inside
  // running text are exempt.
  const targets = [...document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, [role="button"]')]
    .filter(el => visible(el) && !el.closest('p, td, dd, blockquote'))
    .map(el => el.getBoundingClientRect())
    .filter(r => r.width >= 2 && r.height >= 2)
  const near = (a, b) => a !== b && a.left - 8 < b.right && b.left - 8 < a.right && a.top - 8 < b.bottom && b.top - 8 < a.bottom
  const smallTargets = targets.filter(r => (r.height < 24 || r.width < 24) && targets.some(other => near(r, other))).length

  // Animations without a reduced-motion answer.
  let reducedMotionRule = false
  let motionRules = 0
  for (const sheet of document.styleSheets) {
    let rules
    try {
      rules = sheet.cssRules
    } catch {
      continue
    }
    const walk = list => {
      for (const rule of list) {
        if (rule.media && /prefers-reduced-motion/.test(rule.media.mediaText)) reducedMotionRule = true
        if (rule.style && (rule.style.animationName && rule.style.animationName !== 'none')) motionRules++
        if (rule.cssRules) walk(rule.cssRules)
      }
    }
    walk(rules)
  }
  const reducedMotionScript = /prefers-reduced-motion/.test([...document.scripts].map(s => s.textContent).join(''))

  // Text running out of its own box into a neighbour (a table cell, a grid tile): nothing covers it, it just spills.
  const spills = []
  for (const b of blocks) {
    if (b.style.display.startsWith('inline') || b.style.overflowX !== 'visible' || b.el.closest('svg')) continue
    const box = b.el.getBoundingClientRect()
    if (box.width < 8) continue
    // Its own text only: a positioned child poking out is a different matter.
    const lines = [...b.el.childNodes]
      .filter(node => node.nodeType === 3 && node.textContent.trim())
      .flatMap(node => {
        const range = document.createRange()
        range.selectNodeContents(node)
        return [...range.getClientRects()]
      })
      .filter(r => r.width >= 2)
    const past = Math.max(0, ...lines.map(r => r.right - box.right), ...lines.map(r => box.left - r.left))
    if (past > 4) spills.push(`${describe(b.el)} by ${Math.round(past)}px`)
  }

  // Actions that go nowhere: a link to "#" or javascript:, or a link with no address, that looks like an action.
  const deadActions = [...document.querySelectorAll('a')]
    .filter(a => visible(a) && (a.textContent ?? '').trim())
    .filter(a => {
      const href = a.getAttribute('href')
      // A script may handle a role="button" link; anything else without a real address does nothing.
      return href === null ? !a.hasAttribute('role') : href === '#' || href === '' || /^javascript:/i.test(href)
    })
    .map(a => (a.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 30) || describe(a))

  const overflow = document.documentElement.scrollWidth - vw
  const culprits =
    overflow > 1
      ? all
          .filter(el => visible(el) && el.getBoundingClientRect().right > vw + 1 && !el.closest('[style*="overflow"]'))
          .slice(-3)
          .map(describe)
      : []

  const text = document.body.innerText
  const placeholder = (text.match(/lorem ipsum|dolor sit amet|\bacme\b|john doe|jane doe|your (company|logo) here/gi) ?? []).slice(0, 3)

  return {
    width: vw,
    height: document.documentElement.scrollHeight,
    bodySize,
    leading: leading && Math.round(leading * 100) / 100,
    lineLength,
    largestFirstVw: Math.round((largestFirst / vw) * 1000) / 10,
    largestFirst: Math.round(largestFirst),
    heroPicture,
    longHeadlines,
    families: familyShares.map(([f, s]) => `${f} ${Math.round(s * 100)}%`),
    familyCount: familyShares.length,
    sizeSteps,
    failedFonts: [...new Set(failedFonts)],
    tinyText: blocks.filter(b => b.size < 12 && b.text.length >= 3 && !exempt(b.el)).length,
    monoShare: Math.round(monoShare * 100),
    monoSamples: mono.slice(0, 3).map(b => b.text.slice(0, 30)),
    microLabels: microLabels.length,
    microSamples: microLabels.slice(0, 3).map(b => b.text.slice(0, 30)),
    eyebrows,
    numbering: numbering.map(b => b.full),
    hairlines,
    outlined,
    gradients,
    gradientText,
    glass,
    shadows,
    cardRows,
    iconCards,
    accentWords,
    emoji,
    centredShare: Math.round((centred / longText) * 100),
    lowContrast: lowContrast.slice(0, 5),
    lowContrastCount: lowContrast.length,
    worstContrast: lowContrast.length ? Math.min(...lowContrast.map(c => c.value)) : null,
    pictures,
    broken: [...new Set(broken)].slice(0, 5),
    smallTargets,
    animated: motionRules > 0 || document.getAnimations().length > 0,
    reducedMotion: reducedMotionRule || reducedMotionScript,
    overflow: Math.max(0, overflow),
    spills: spills.slice(0, 5),
    deadActions: [...new Set(deadActions)].slice(0, 5),
    culprits,
    placeholder,
    grounds: grounds.map(([h, s, l]) => [Math.round(h), Math.round(s * 100) / 100, Math.round(l * 100) / 100]),
    accents: accentHues.map(([h, s, l]) => [Math.round(h), Math.round(s * 100) / 100, Math.round(l * 100) / 100]),
  }
}

/** One screen while scrolling: text covered by something else, and how much of the screen is empty. */
export function measureScreen() {
  const vw = innerWidth
  const vh = innerHeight
  // Up the tree, through shadow roots to their hosts.
  const up = node => node.parentElement ?? (node.parentNode instanceof ShadowRoot ? node.parentNode.host : null)
  // Development overlays (Next's badge, Vite's error overlay, Astro's toolbar) are not part of the page.
  const DEV = 'nextjs-portal, vite-error-overlay, astro-dev-toolbar, astro-dev-overlay, nuxt-devtools-container, #__nuxt-devtools-container'
  const pinned = el => {
    for (let node = el; node && node.nodeType === 1; node = up(node)) {
      if (node.matches(DEV)) return true
      const position = getComputedStyle(node).position
      if (position === 'fixed' || position === 'sticky') return true
    }
    return false
  }
  // What a visitor's pointer lands on, inside shadow roots too.
  const hitAt = (x, y) => {
    let hit = document.elementFromPoint(x, y)
    while (hit?.shadowRoot) {
      const inner = hit.shadowRoot.elementFromPoint(x, y)
      if (!inner || inner === hit) break
      hit = inner
    }
    return hit
  }
  const covered = []
  for (const el of document.querySelectorAll('h1, h2, h3, h4, p, li, a, button, figcaption, blockquote')) {
    if (pinned(el) || !(el.textContent ?? '').trim()) continue
    if (el.checkVisibility && !el.checkVisibility()) continue
    // Sample the visible text itself (its first real line), not the element's box: screen-reader-only text and
    // empty padding are not something a visitor reads.
    const range = document.createRange()
    range.selectNodeContents(el)
    const r = [...range.getClientRects()].find(rect => rect.width >= 12 && rect.height >= 8)
    if (!r || r.bottom < 80 || r.top > vh - 10) continue
    const points = [0.2, 0.5, 0.8].map(fx => [r.left + r.width * fx, r.top + r.height / 2]).filter(([x, y]) => x > 0 && x < vw && y > 80 && y < vh)
    let hidden = 0
    for (const [x, y] of points) {
      const hit = hitAt(x, y)
      if (hit && hit !== el && !el.contains(hit) && !hit.contains(el) && !pinned(hit)) hidden++
    }
    if (points.length && hidden / points.length >= 0.6) covered.push((el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40))
  }
  // Fill: sample a grid; a point is filled by text, media, or a ground that differs from the page's.
  const pageBg = getComputedStyle(document.body).backgroundColor
  let filled = 0
  let total = 0
  for (let gx = 0; gx < 16; gx++)
    for (let gy = 0; gy < 10; gy++) {
      const x = ((gx + 0.5) / 16) * vw
      const y = ((gy + 0.5) / 10) * vh
      total++
      const hit = document.elementFromPoint(x, y)
      if (!hit || hit === document.body || hit === document.documentElement) continue
      if (hit.matches('img, video, canvas, svg, svg *, picture, input, textarea, button')) {
        filled++
        continue
      }
      const style = getComputedStyle(hit)
      if (style.backgroundImage !== 'none' || (style.backgroundColor !== pageBg && style.backgroundColor !== 'rgba(0, 0, 0, 0)')) {
        filled++
        continue
      }
      const range = document.createRange()
      let onText = false
      for (const node of hit.childNodes) {
        if (node.nodeType !== 3 || !node.textContent.trim()) continue
        range.selectNodeContents(node)
        for (const rect of range.getClientRects())
          if (x >= rect.left - 24 && x <= rect.right + 24 && y >= rect.top - 12 && y <= rect.bottom + 12) onText = true
      }
      if (onText) filled++
    }
  return { covered, fill: Math.round((filled / total) * 100) }
}
