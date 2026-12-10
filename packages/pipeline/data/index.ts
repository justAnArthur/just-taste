// The curator's starting data: the seed list, the default rubric, and the sources it must never take from.
import { readFile } from 'node:fs/promises'

/** The URLs in seeds.txt, without comments or blank lines. */
export async function seeds(): Promise<string[]> {
  const text = await readFile(new URL('./seeds.txt', import.meta.url), 'utf8')
  return text
    .split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'))
}

/** The rubric in force until an admin writes one (the newest `rubric` row wins). */
export const defaultRubric = (): Promise<string> => readFile(new URL('./rubric.md', import.meta.url), 'utf8')

/** Curated design libraries and galleries: never candidates themselves (a gallery is not a design to judge); discovery reads some of them for sites (GALLERIES). */
export const DENYLIST = [
  'awwwards.com',
  'godly.website',
  'siteinspire.com',
  'regards.design',
  'land-book.com',
  'lapa.ninja',
  'onepagelove.com',
  'httpster.net',
  'minimal.gallery',
  'saaslandingpage.com',
  'landingfolio.com',
  'cssdesignawards.com',
  'thefwa.com',
  'mobbin.com',
  'refero.design',
  'savee.it',
  'hoverstat.es',
  'darkmodedesign.com',
  'bestfolios.com',
  'curated.design',
  'deadsimplesites.com',
  'webflow.com/made-in-webflow',
  'framer.com/gallery',
  'cosmos.so/e',
]

/** Hosts that are platforms, not designed homepages: never candidates themselves. */
export const PLATFORM_HOSTS = [
  'twitter.com',
  'x.com',
  'facebook.com',
  'instagram.com',
  'linkedin.com',
  'youtube.com',
  'youtu.be',
  'github.com',
  'gitlab.com',
  'medium.com',
  'substack.com',
  'tiktok.com',
  'threads.net',
  'bsky.app',
  'discord.gg',
  'discord.com',
  't.me',
  'apps.apple.com',
  'play.google.com',
  'google.com',
  'news.ycombinator.com',
  'producthunt.com',
  'reddit.com',
  'wikipedia.org',
  'pinterest.com',
  'dribbble.com',
  'behance.net',
  'notion.site',
  'vimeo.com',
  'spotify.com',
  // Referral links that galleries put on their cards.
  'framer.link',
  'try.webflow.com',
]
