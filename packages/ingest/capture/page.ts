// The browser half of a web capture. `capturePage` must stay self-contained (no outer names, no imports at all, not
// even dynamic ones, which bundlers rewrite into their own loaders): the sandbox capturer ships its source text into a
// Vercel Sandbox and runs it there. The file helpers it needs come in as `io` from whoever runs it.
import type { Browser } from 'playwright-core'

export interface PageOptions {
  userAgent: string
  /** Desktop screenshots stop here; longer pages are cut. */
  maxHeight: number
  video: boolean
}

export interface SectionRect {
  section: string
  title: string
  x: number
  y: number
  width: number
  height: number
}

/** The node file helpers the video recording needs, handed in so `capturePage` imports nothing. */
export interface CaptureIo {
  mkdtemp(prefix: string): Promise<string>
  readFile(path: string): Promise<Buffer>
  rm(path: string, options: { recursive: boolean; force: boolean }): Promise<void>
  tmpdir(): string
  join(...parts: string[]): string
}

/** What the browser saw, before any image processing. Screenshots are PNG, base64 so it crosses process boundaries. */
export interface RawCapture {
  url: string
  title: string
  desktop: string
  mobile: string
  video?: string
  fonts: string[]
  colors: string[]
  framework?: string
  sections: SectionRect[]
}

export async function capturePage(browser: Browser, url: string, options: PageOptions, io: CaptureIo): Promise<RawCapture> {
  const settle = async (page: import('playwright-core').Page) => {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 })
    await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await dismissBanners(page)
  }

  // Most privacy-preserving choice only: reject / necessary-only. Never accept.
  const reject =
    /^\s*(reject|decline|deny|refuse)( all)?( cookies| optional cookies| non-essential( cookies)?)?\s*$|(only|necessary|essential) (cookies )?(only)?|continue without accepting|do not consent|don.t consent|disagree( and close)?|i do not agree|alle ablehnen|ablehnen|tout refuser|rechazar todo|rifiuta/i

  /** Banners often arrive a moment after load: look for a reject button for a few seconds, then hide what is left. */
  const dismissBanners = async (page: import('playwright-core').Page) => {
    for (let tries = 0; tries < 6; tries++) {
      let clicked = false
      for (const frame of page.frames()) {
        const button = frame.locator('button, [role="button"], a[href="#"], input[type="button"]').filter({ hasText: reject }).first()
        if (await button.isVisible().catch(() => false)) {
          clicked = await button.click({ timeout: 2_000 }).then(
            () => true,
            () => false,
          )
          if (clicked) break
        }
      }
      if (clicked) break
      await page.waitForTimeout(500)
    }
    await hideBanners(page)
  }

  /**
   * Banners that offered no reject button are hidden, not answered: known consent tools, and any fixed or sticky box
   * that talks about cookies or consent. Through the DOM rather than a style tag, which a page's CSP may refuse.
   */
  const hideBanners = (page: import('playwright-core').Page) =>
    page
      .evaluate(() => {
        const known =
          '#onetrust-consent-sdk,#onetrust-banner-sdk,#CybotCookiebotDialog,#usercentrics-root,.cc-window,.cky-consent-container,#cookie-banner,#cookie-consent,[class*="cookie-banner" i],[class*="CookieBanner"],[class*="consent" i][role="dialog"],[id*="cookie-notice" i],[aria-label*="cookie" i][role="dialog"]'
        const hide = (element: Element) => (element as HTMLElement).style.setProperty('display', 'none', 'important')
        document.querySelectorAll(known).forEach(hide)
        // A modal already open at load is an interruption (store locator, newsletter, age gate), never the design.
        document.querySelectorAll('dialog[open], [aria-modal="true"]').forEach(hide)
        const consentish = /cookie|consent|cmp|sp_message|privacy-manager|didomi|trustarc|quantcast/i
        for (const element of document.querySelectorAll('body *')) {
          const style = getComputedStyle(element)
          if (style.position !== 'fixed' && style.position !== 'sticky') continue
          const text = element.textContent ?? ''
          // A consent tool by name: its box or its iframe (Sourcepoint, TrustArc…), whose text the page can't read.
          const names = `${element.id} ${typeof element.className === 'string' ? element.className : ''} ${element instanceof HTMLIFrameElement ? `${element.name} ${element.title} ${element.src}` : ''}`
          if (consentish.test(names)) hide(element)
          else if (text.length < 1_500 && /cookie|consent/i.test(text)) hide(element)
          else {
            const box = element.getBoundingClientRect()
            const media = element.querySelector('canvas, video, img, svg')
            // A popup: a fixed box floating in the middle of the screen, touching no edge (navs, bars and chat
            // buttons sit on an edge or in a corner).
            const floating =
              style.position === 'fixed' &&
              text.trim().length > 0 &&
              text.length < 1_500 &&
              box.top > 40 &&
              box.bottom < innerHeight - 40 &&
              box.left > 16 &&
              box.right < innerWidth - 16 &&
              box.width > innerWidth * 0.2 &&
              Math.abs(box.left + box.width / 2 - innerWidth / 2) < innerWidth * 0.1
            // A popup's dimming layer: a translucent or blurring layer over the whole screen, empty or holding the
            // popup itself (a short text, no pictures of its own).
            const dimming =
              style.position === 'fixed' &&
              !media &&
              text.length < 1_500 &&
              box.width >= innerWidth * 0.9 &&
              box.height >= innerHeight * 0.9 &&
              (/rgba\([^)]*, 0?\.\d+\)/.test(style.backgroundColor) || style.backdropFilter !== 'none')
            if (floating || dimming) hide(element)
          }
        }
      })
      .catch(() => undefined)

  const scrollThrough = (page: import('playwright-core').Page, limit: number, durationMs: number) =>
    page.evaluate(
      ([limit, durationMs]) =>
        new Promise<void>(done => {
          const end = Math.min(document.documentElement.scrollHeight, limit) - innerHeight
          const start = performance.now()
          const step = (now: number) => {
            const t = Math.min(1, (now - start) / durationMs)
            scrollTo(0, end * t)
            if (t < 1) requestAnimationFrame(step)
            else done()
          }
          requestAnimationFrame(step)
        }),
      [limit, durationMs] as const,
    )

  // Twice the CSS pixels, so the picture stays sharp on high-density screens.
  // Reduced motion: many sites then render their final state at once instead of fading in (a blank hero otherwise).
  // bypassCSP: our own hiding and measuring scripts must run on pages with strict policies.
  const desktopContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent: options.userAgent,
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
    bypassCSP: true,
  })
  try {
    const page = await desktopContext.newPage()
    await settle(page)
    // Scroll once so lazy images and scroll-triggered reveals have rendered.
    await scrollThrough(page, options.maxHeight, 1_500)
    await page.evaluate(() => scrollTo(0, 0))
    await page.waitForTimeout(1_200)

    const found = await page.evaluate(() => {
      const hex = (value: string) => {
        const m = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/)
        if (!m || (m[4] !== undefined && Number(m[4]) < 0.5)) return null
        return `#${[m[1], m[2], m[3]].map(v => Number(v).toString(16).padStart(2, '0')).join('')}`
      }
      const tally = (map: Map<string, number>, key: string | null, weight: number) => key && map.set(key, (map.get(key) ?? 0) + weight)
      const top = (map: Map<string, number>, n: number) =>
        [...map.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, n)
          .map(([k]) => k)

      const fonts = new Map<string, number>()
      const generic = /^(serif|sans-serif|monospace|system-ui|-apple-system|blinkmacsystemfont|ui-\w+|inherit|initial|emoji|apple color emoji|segoe ui emoji)$/i
      for (const el of Array.from(document.querySelectorAll('h1, h2, h3, p, a, button, li, span'))) {
        const text = el.textContent?.trim().length ?? 0
        if (!text || (el as HTMLElement).offsetParent === null) continue
        const family = getComputedStyle(el)
          .fontFamily.split(',')
          .map(f => f.trim().replace(/^["']|["']$/g, ''))
          .find(f => !generic.test(f))
        tally(fonts, family ?? null, Math.min(text, 200) * (/^H\d$/.test(el.tagName) ? 3 : 1))
      }

      const colors = new Map<string, number>()
      const elements = Array.from(document.querySelectorAll('body, body *')).slice(0, 2_000)
      for (const el of elements) {
        const rect = el.getBoundingClientRect()
        if (rect.width * rect.height < 1 || rect.top + scrollY > 3_000) continue
        const style = getComputedStyle(el)
        tally(colors, hex(style.backgroundColor), Math.min(rect.width, innerWidth) * Math.min(rect.height, 1_000))
        if (el.childNodes.length && Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent?.trim())) tally(colors, hex(style.color), 2_000)
      }

      const html = document.documentElement.outerHTML.slice(0, 400_000)
      const generator = document.querySelector('meta[name="generator" i]')?.getAttribute('content') ?? ''
      const markers: [string, boolean][] = [
        ['Framer', /framer/i.test(generator) || html.includes('framerusercontent.com') || !!document.querySelector('[data-framer-name]')],
        ['Webflow', /webflow/i.test(generator) || !!document.querySelector('html[data-wf-site], [data-wf-page]')],
        ['Next.js', !!document.querySelector('#__next') || html.includes('/_next/static/')],
        ['Nuxt', !!document.querySelector('#__nuxt') || html.includes('/_nuxt/')],
        ['Astro', !!document.querySelector('astro-island') || /astro/i.test(generator)],
        ['Gatsby', !!document.querySelector('#___gatsby')],
        ['WordPress', /wordpress/i.test(generator) || html.includes('/wp-content/')],
        ['Squarespace', /squarespace/i.test(generator) || html.includes('static1.squarespace.com')],
        ['Wix', /wix/i.test(generator) || html.includes('static.wixstatic.com')],
        ['Shopify', html.includes('cdn.shopify.com')],
        ['Ghost', /ghost/i.test(generator)],
        ['Hugo', /hugo/i.test(generator)],
      ]
      const framework = markers.find(([, hit]) => hit)?.[0] ?? (generator.split(/\s/)[0] || undefined)

      const sections: { section: string; title: string; x: number; y: number; width: number; height: number }[] = []
      const add = (section: string, title: string, el: Element | null, maxHeight: number) => {
        if (!el) return
        const r = el.getBoundingClientRect()
        if (r.width < innerWidth * 0.5 || r.height < (section === 'navigation' ? 40 : 80)) return
        const rect = {
          section,
          title,
          x: Math.max(0, r.left + scrollX),
          y: r.top + scrollY,
          width: Math.min(r.width, innerWidth),
          height: Math.min(r.height, maxHeight),
        }
        const overlaps = sections.some(s => {
          const shared = Math.max(0, Math.min(s.y + s.height, rect.y + rect.height) - Math.max(s.y, rect.y))
          return shared > 0.7 * Math.min(s.height, rect.height)
        })
        if (!overlaps && !sections.some(s => s.section === section)) sections.push(rect)
      }
      const header = document.querySelector('header, [role="banner"]') ?? document.querySelector('nav')
      add('navigation', 'Navigation', header, 400)
      const headerBottom = header ? header.getBoundingClientRect().bottom + scrollY : 0
      const hero = Array.from(document.querySelectorAll('[class*="hero" i], main section, section, main > div, body > div > div')).find(el => {
        const r = el.getBoundingClientRect()
        return r.top + scrollY < 900 && r.top + scrollY >= headerBottom - 20 && r.height >= 300 && r.height <= innerHeight * 2.5 && r.width >= innerWidth * 0.8
      })
      if (hero) add('hero', 'Hero', hero, 1_400)
      else sections.push({ section: 'hero', title: 'Hero', x: 0, y: headerBottom, width: innerWidth, height: innerHeight })
      const kinds: [string, RegExp][] = [
        ['pricing', /pricing|plans?\b|per month/i],
        ['faq', /\bfaq\b|frequently asked|questions/i],
        ['testimonials', /testimonial|what (people|our customers|they) say|loved by|wall of love/i],
        ['logos', /trusted by|used by|teams at|companies/i],
        ['features', /features|everything you need|how it works/i],
        ['stats', /by the numbers|in numbers/i],
        ['team', /\bteam\b|people behind/i],
        ['blog', /\bblog\b|journal|latest (news|posts)|changelog/i],
        ['cta', /get started|start (building|for free|today)|try .* free|ready to/i],
        ['contact', /contact|get in touch/i],
      ]
      for (const heading of Array.from(document.querySelectorAll('h2, h3'))) {
        const text = heading.textContent?.trim() ?? ''
        const kind = kinds.find(([, pattern]) => pattern.test(text))
        if (kind) add(kind[0], text.slice(0, 80), heading.closest('section') ?? heading.parentElement?.parentElement ?? null, 1_600)
      }
      add('footer', 'Footer', Array.from(document.querySelectorAll('footer, [role="contentinfo"]')).at(-1) ?? null, 1_000)
      return { title: document.title, fonts: top(fonts, 6), colors: top(colors, 6), framework, sections: sections.slice(0, 8) }
    })

    const height = Math.min(await page.evaluate(() => document.documentElement.scrollHeight), options.maxHeight)
    // A banner that came late (on scroll, or after a timer) goes before the picture is taken.
    await hideBanners(page)
    const desktop = await page.screenshot({ type: 'png', fullPage: true, clip: { x: 0, y: 0, width: 1440, height }, animations: 'disabled' })
    const finalUrl = page.url()

    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      userAgent: `${options.userAgent} Mobile`,
      reducedMotion: 'reduce',
      bypassCSP: true,
    })
    let mobile: Buffer
    try {
      const mobilePage = await mobileContext.newPage()
      await settle(mobilePage)
      // Lazy images below the first screen load only once scrolled to.
      await scrollThrough(mobilePage, 844 * 3, 800)
      await mobilePage.evaluate(() => scrollTo(0, 0))
      await mobilePage.waitForTimeout(400)
      await hideBanners(mobilePage)
      const mobileHeight = Math.min(await mobilePage.evaluate(() => document.documentElement.scrollHeight), 844 * 3)
      mobile = await mobilePage.screenshot({ type: 'png', fullPage: true, clip: { x: 0, y: 0, width: 390, height: mobileHeight } })
    } finally {
      await mobileContext.close()
    }

    let video: string | undefined
    if (options.video) {
      const { mkdtemp, readFile, rm, tmpdir, join } = io
      const dir = await mkdtemp(join(tmpdir(), 'just-taste-video-'))
      try {
        const size = { width: 1280, height: 800 }
        const videoContext = await browser.newContext({ viewport: size, userAgent: options.userAgent })
        const videoPage = await videoContext.newPage()
        await settle(videoPage)
        await videoPage.waitForTimeout(800)
        // Only the scroll is recorded, not the loading and banner handling before it (most of the file otherwise).
        const path = `${dir}/scroll.webm`
        await videoPage.screencast.start({ path, size })
        await videoPage.waitForTimeout(500)
        await scrollThrough(videoPage, 6_000, 5_000)
        await videoPage.screencast.stop()
        await videoContext.close()
        video = (await readFile(path)).toString('base64')
      } catch (error) {
        // Recording needs Playwright's ffmpeg; without it the capture goes on with stills only.
        console.warn(`no scroll video for ${url}: ${(error as Error).message.split('\n')[0]}`)
      } finally {
        await rm(dir, { recursive: true, force: true })
      }
    }

    return { url: finalUrl, ...found, desktop: desktop.toString('base64'), mobile: mobile.toString('base64'), video }
  } finally {
    await desktopContext.close()
  }
}
