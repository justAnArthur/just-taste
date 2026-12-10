import { afterEach, expect, test } from 'bun:test'
import sharp from 'sharp'
import { assemble, isAllowed, isBotCheck, isSignInWall, runnerScript } from './capture/index.ts'
import { fixture } from './fixtures/index.ts'
import { assertPublicHost, isPublicUrl, readCapped, readMeta } from './http.ts'
import { fromUpload, ingest, resolverFor } from './index.ts'
import { renditions } from './pinterest.ts'
import { syndicationToken } from './x.ts'

const png = (background = '#224466', width = 640, height = 480) =>
  sharp({ create: { width, height, channels: 3, background } })
    .png()
    .toBuffer()

type Route = Response | (() => Response | Promise<Response>)
const realFetch = globalThis.fetch
const requested: string[] = []

/** No network in tests: each URL answers from a fixture; anything else is a 404. */
async function serve(routes: Record<string, Route>) {
  requested.length = 0
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : String(input)
    requested.push(url)
    const route = routes[url]
    if (!route) return new Response('not found', { status: 404 })
    return typeof route === 'function' ? route() : route.clone()
  }) as typeof fetch
}
afterEach(() => {
  globalThis.fetch = realFetch
})

const html = (name: string) => new Response(fixture(name), { headers: { 'content-type': 'text/html' } })
const json = (name: string) => new Response(fixture(name), { headers: { 'content-type': 'application/json' } })
const image = async (background?: string) => {
  const bytes = await png(background)
  return () => new Response(bytes, { headers: { 'content-type': 'image/png' } })
}

test('resolvers are picked by URL, most specific first', () => {
  const name = (url: string) => resolverFor(new URL(url))?.name
  expect(name('https://x.com/vercel/status/1628832338187636740')).toBe('x')
  expect(name('https://twitter.com/vercel/status/1628832338187636740?s=20')).toBe('x')
  expect(name('https://x.com/vercel')).toBe('generic')
  expect(name('https://www.pinterest.com/pin/99360735500167749/')).toBe('pinterest')
  expect(name('https://pin.it/1ZVbxW6')).toBe('pinterest')
  expect(name('https://dribbble.com/shots/23456789-Fintech-Dashboard')).toBe('dribbble')
  expect(name('https://www.behance.net/gallery/187654321/Nordic')).toBe('behance')
  expect(name('https://linear.app/')).toBe('generic')
})

test('an X post with photos: the media, the text and the author from syndication', async () => {
  const id = '1800000000000000001'
  await serve({
    [`https://cdn.syndication.twimg.com/tweet-result?id=${id}&lang=en&token=${syndicationToken(id)}`]: json('x-photos.json'),
    'https://pbs.twimg.com/media/GQabc1.jpg?name=large': await image('#111111'),
    'https://pbs.twimg.com/media/GQabc2.jpg?name=large': await image('#eeeeee'),
  })
  const captured = await ingest.fromUrl(`https://x.com/whoever/status/${id}`)
  expect(captured.platform).toBe('x')
  expect(captured.authorHandle).toBe('raunofreiberg')
  expect(captured.sourceUrl).toBe(`https://x.com/whoever/status/${id}`)
  expect(captured.title).toBe('New landing page, dark mode and a lot of grain')
  expect(captured.image.contentType).toBe('image/webp')
  expect(captured.sections?.map(section => [section.section, section.title])).toEqual([['gallery', 'Image 2']])
  expect(captured.phash).toMatch(/^[0-9a-f]{16}$/)
})

test('an X post without media (or withheld) falls back to the page og:image', async () => {
  const id = '1628832338187636740'
  await serve({
    [`https://cdn.syndication.twimg.com/tweet-result?id=${id}&lang=en&token=${syndicationToken(id)}`]: json('x-text-only.json'),
    [`https://x.com/vercel/status/${id}`]: html('x-status-page.html'),
    'https://pbs.twimg.com/media/GQog1.jpg:large': await image(),
  })
  const captured = await ingest.fromUrl(`https://x.com/vercel/status/${id}`)
  expect([captured.platform, captured.authorHandle, captured.title]).toEqual(['x', 'vercel', 'Rauno on X: "New landing page"'])

  const gone = '1846987139428634858'
  await serve({
    [`https://cdn.syndication.twimg.com/tweet-result?id=${gone}&lang=en&token=${syndicationToken(gone)}`]: json('x-tombstone.json'),
    [`https://x.com/someone/status/${gone}`]: html('x-status-page.html'),
    'https://pbs.twimg.com/media/GQog1.jpg:large': await image(),
  })
  expect((await ingest.fromUrl(`https://x.com/someone/status/${gone}`)).authorHandle).toBe('someone')
})

test('a pin: oEmbed author and the original rendition; pin.it short links are followed', async () => {
  const embed = 'https://www.pinterest.com/oembed.json?url=https%3A%2F%2Fwww.pinterest.com%2Fpin%2F99360735500167749%2F'
  await serve({
    'https://pin.it/1ZVbxW6': new Response(null, { status: 308, headers: { location: 'https://www.pinterest.com/pin/99360735500167749/sent/?invite_code=x' } }),
    [embed]: json('pinterest-oembed.json'),
    'https://i.pinimg.com/originals/a7/66/56/a76656e966b1958f568d63c3f1c05aec.jpg': await image(),
  })
  const captured = await ingest.fromUrl('https://pin.it/1ZVbxW6')
  expect([captured.platform, captured.authorHandle, captured.title, captured.sourceUrl]).toEqual([
    'pinterest',
    'kentbrew',
    'Next stop: Pinterest!',
    'https://pin.it/1ZVbxW6',
  ])
  expect(renditions('https://i.pinimg.com/236x/a7/x.jpg')).toEqual(['https://i.pinimg.com/originals/a7/x.jpg', 'https://i.pinimg.com/736x/a7/x.jpg'])
})

test('a pin without oEmbed uses the pin page og:image', async () => {
  await serve({
    'https://www.pinterest.com/pin/99360735500167749/': html('pinterest-pin.html'),
    'https://i.pinimg.com/736x/a7/66/56/a76656e966b1958f568d63c3f1c05aec.jpg': await image(),
  })
  const captured = await ingest.fromUrl('https://www.pinterest.com/pin/99360735500167749/')
  expect(captured.title).toStartWith('Goodbye Live Tweeting')
  expect(captured.authorHandle).toBeNull()
})

test('dribbble and behance: og:image and author', async () => {
  await serve({
    'https://dribbble.com/shots/23456789-Fintech-Dashboard': html('dribbble-shot.html'),
    'https://cdn.dribbble.com/userupload/12345678/file/original-0a1b2c3d.png': await image(),
    'https://www.behance.net/gallery/187654321/Nordic-Type-Foundry-Brand-Identity': html('behance-project.html'),
    'https://mir-s3-cdn-cf.behance.net/projects/808/abcdef123456.png': await image(),
  })
  const shot = await ingest.fromUrl('https://dribbble.com/shots/23456789-Fintech-Dashboard')
  expect([shot.platform, shot.authorHandle, shot.title]).toEqual(['dribbble', 'Jane Park', 'Fintech Dashboard'])
  const project = await ingest.fromUrl('https://www.behance.net/gallery/187654321/Nordic-Type-Foundry-Brand-Identity')
  expect([project.platform, project.authorHandle, project.title]).toEqual(['behance', 'Oskar Lind', 'Nordic Type Foundry — Brand Identity'])
})

test('a URL serving an image directly is that image; uploads are titled from the file name', async () => {
  await serve({ 'https://cdn.example.com/shots/grainy-hero.png': await image() })
  const direct = await ingest.fromUrl('https://cdn.example.com/shots/grainy-hero.png')
  expect([direct.platform, direct.title, direct.image.width]).toEqual(['other', 'grainy-hero.png', 640])
  const upload = await fromUpload(new Uint8Array(await png()), 'my_dark-hero.png')
  expect([upload.platform, upload.title, upload.sourceUrl]).toEqual(['upload', 'my dark hero', null])
  expect(upload.hints?.palette?.[0]).toBe('#224466')
})

test('private and local addresses are refused, before any request', async () => {
  await serve({})
  for (const url of ['http://localhost:3000/', 'http://169.254.169.254/latest/meta-data', 'http://10.0.0.8/', 'http://[::1]/', 'file:///etc/passwd'])
    expect(isPublicUrl(new URL(url))).toBe(false)
  await expect(ingest.fromUrl('http://127.0.0.1:5432/')).rejects.toThrow()
  expect(requested).toEqual([])
  expect(isPublicUrl(new URL('https://linear.app/'))).toBe(true)
})

test('SSRF: odd spellings of private hosts, and names that resolve to private addresses, are refused', async () => {
  for (const url of [
    'http://localhost./',
    'http://[::7f00:1]/',
    'http://[64:ff9b::a9fe:a9fe]/',
    'http://224.0.0.1/',
    'http://198.18.0.1/',
    'http://0x7f.1/',
    'http://2130706433/',
  ])
    expect(isPublicUrl(new URL(url))).toBe(false)
  const resolvesTo = (address: string) => async () => [address]
  await expect(assertPublicHost(new URL('http://127.0.0.1.nip.io/'), resolvesTo('127.0.0.1'))).rejects.toThrow('private address')
  await expect(assertPublicHost(new URL('http://metadata.example/'), resolvesTo('169.254.169.254'))).rejects.toThrow('private address')
  await expect(assertPublicHost(new URL('http://v6.example/'), resolvesTo('fd00::1'))).rejects.toThrow('private address')
  await assertPublicHost(new URL('https://linear.app/'), resolvesTo('76.76.21.21'))
})

test('a body is refused past its cap, with or without Content-Length', async () => {
  const stream = () =>
    new ReadableStream({ start: controller => (controller.enqueue(new Uint8Array(600)), controller.enqueue(new Uint8Array(600)), controller.close()) })
  await expect(readCapped(new Response(stream()), 1_000)).rejects.toThrow('too large')
  await expect(readCapped(new Response('x'.repeat(10), { headers: { 'content-length': '5000' } }), 1_000)).rejects.toThrow('too large')
  expect((await readCapped(new Response(stream()), 2_000)).byteLength).toBe(1_200)
})

test('robots.txt: our own group wins over *, longest rule wins', () => {
  const robots = fixture('robots.txt')
  expect(isAllowed(robots, new URL('https://a.test/no-curators/x'))).toBe(false)
  // Our group replaces `*`, so /private is open to us.
  expect(isAllowed(robots, new URL('https://a.test/private'))).toBe(true)
  expect(isAllowed(robots, new URL('https://a.test/private'), 'SomeBot')).toBe(false)
  expect(isAllowed(robots, new URL('https://a.test/private/press'), 'SomeBot')).toBe(true)
  expect(isAllowed(robots, new URL('https://a.test/'), 'GPTBot')).toBe(false)
  expect(isAllowed('User-agent: *\nDisallow: /*.pdf$', new URL('https://a.test/a.pdf'))).toBe(false)
  expect(isAllowed('User-agent: *\nDisallow:', new URL('https://a.test/a'))).toBe(true)
  // An empty User-agent line is nobody's group, so `*` still applies to us.
  expect(isAllowed('User-agent:\nAllow: /\n\nUser-agent: *\nDisallow: /', new URL('https://a.test/a'))).toBe(false)
})

test('meta tags are read in any attribute order, entities decoded', () => {
  const meta = readMeta(fixture('pinterest-pin.html'))
  expect(meta['og:image']).toBe('https://i.pinimg.com/736x/a7/66/56/a76656e966b1958f568d63c3f1c05aec.jpg')
  expect(readMeta(`<meta content='A &amp; B' property='og:title'>`)['og:title']).toBe('A & B')
})

/** A page of bands that look different (a gradient rising left to right, then falling), with a white band from 2000 to 2600. */
async function bandedPage(width: number, height: number, scale = 1) {
  const pixels = Buffer.alloc(width * height * 3)
  for (let row = 0; row < height; row++)
    for (let x = 0; x < width; x++) {
      const rising = Math.round((x / width) * 255)
      const value = row >= 2000 * scale && row < 2600 * scale ? 255 : row < 1000 * scale ? rising : 255 - rising
      pixels.fill(value, (row * width + x) * 3, (row * width + x) * 3 + 3)
    }
  return sharp(pixels, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer()
}

test.each([1, 2])('assemble keeps sections that stand on their own and merges colour hints (a %dx capture)', async scale => {
  const desktop = await bandedPage(1440 * scale, 3000 * scale, scale)
  const mobile = await png('#101010', 780, 1600)
  const captured = await assemble('https://example.com/', {
    url: 'https://example.com/',
    title: '',
    desktop: desktop.toString('base64'),
    mobile: mobile.toString('base64'),
    fonts: ['Inter'],
    colors: ['#101010', '#121212', '#ff5500'],
    framework: 'Framer',
    sections: [
      { section: 'navigation', title: 'Navigation', x: 0, y: 0, width: 1440, height: 64 },
      { section: 'hero', title: 'Hero', x: 0, y: 0, width: 1440, height: 900 },
      { section: 'pricing', title: 'Pricing', x: 0, y: 1000, width: 1440, height: 800 },
      { section: 'faq', title: 'Questions', x: 0, y: 2000, width: 1440, height: 600 },
      { section: 'footer', title: 'Footer', x: 0, y: 2900, width: 1440, height: 600 },
      { section: 'bogus', title: 'Nope', x: 0, y: 100, width: 1440, height: 300 },
      { section: 'contact', title: 'Below the cut', x: 0, y: 5000, width: 1440, height: 600 },
    ],
  })
  expect(captured.title).toBe('example.com')
  // The nav and footer are thin strips, the hero is the page's own first screen, the FAQ is blank.
  expect(captured.sections?.map(section => [section.section, section.image.height])).toEqual([['pricing', 800 * scale]])
  expect(captured.hints?.fonts).toEqual(['Inter'])
  expect(captured.hints?.framework).toBe('Framer')
  expect(captured.mobile?.width).toBe(780)
})

test('the sandbox runner ships a capturePage that imports nothing, so a bundler cannot rewrite its imports', () => {
  const script = runnerScript()
  const body = script.slice(script.indexOf('const capturePage'))
  expect(body).not.toMatch(/\bimport\(|\brequire\(/)
  expect(script).toContain('{ mkdtemp, readFile, rm, tmpdir, join }')
})

test('bot-check titles are recognised; real titles are not', () => {
  for (const title of ['Just a moment...', 'Attention Required! | Cloudflare', 'Access Denied', 'DDoS-Guard']) expect(isBotCheck(title)).toBe(true)
  for (const title of ['Linear – Plan and build products', 'Nothing | UK', 'Momentum']) expect(isBotCheck(title)).toBe(false)
})

test('a homepage that lands on a sign-in page is recognised', () => {
  expect(isSignInWall('https://claude.ai/', 'https://claude.ai/login', 'Claude')).toBe(true)
  expect(isSignInWall('https://claude.ai/', 'https://claude.ai/', 'Sign in or create an account | Claude.ai')).toBe(true)
  expect(isSignInWall('https://linear.app/', 'https://linear.app/', 'Linear – Plan and build products')).toBe(false)
  // A page asked for by its own sign-in address is what was asked for.
  expect(isSignInWall('https://example.com/login', 'https://example.com/login', 'Example')).toBe(false)
  expect(isSignInWall('https://authentik.example/', 'https://authentik.example/', 'Authentik')).toBe(false)
})
