// The tag taxonomy: the closed vocabularies the tagger must pick from, so filters have stable values.

export const KINDS = ['site', 'section', 'interaction', 'image'] as const
export const ORIGINS = ['agent', 'user'] as const
export const PLATFORMS = ['web', 'x', 'pinterest', 'dribbble', 'behance', 'instagram', 'upload', 'other'] as const
export const STATUSES = ['candidate', 'review', 'published', 'rejected'] as const
export const VISIBILITIES = ['public', 'private'] as const

export const STYLES = [
  'minimal',
  'dark',
  'light',
  'brutalist',
  'editorial',
  'gradient',
  '3d',
  'illustrative',
  'playful',
  'corporate',
  'luxury',
  'retro',
  'monochrome',
  'colorful',
  'glass',
  'grid',
  'typographic',
  'photographic',
] as const

export const SECTIONS = [
  'hero',
  'navigation',
  'features',
  'pricing',
  'testimonials',
  'logos',
  'cta',
  'faq',
  'footer',
  'gallery',
  'blog',
  'about',
  'team',
  'contact',
  'stats',
  'product',
  'signup',
  'other',
] as const

export const MOTIONS = ['scroll', 'hover', 'menu', 'loader', 'cursor', 'transition', 'marquee', 'parallax', 'canvas', 'video', 'none'] as const

export type Kind = (typeof KINDS)[number]
export type Origin = (typeof ORIGINS)[number]
export type Platform = (typeof PLATFORMS)[number]
export type Status = (typeof STATUSES)[number]
export type Visibility = (typeof VISIBILITIES)[number]
export type Style = (typeof STYLES)[number]
export type Section = (typeof SECTIONS)[number]
export type Motion = (typeof MOTIONS)[number]

/** Both embeddings (image and text) live in one multimodal space of this many dimensions. */
export const EMBEDDING_DIMENSIONS = 1024
