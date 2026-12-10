// Crawlers may read the library and its items, but not every filter combination (each one renders a page), private
// pages or the API.
import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/*?', '/api/', '/saves', '/collections', '/review', '/consent', '/sign-in'] } }
}
