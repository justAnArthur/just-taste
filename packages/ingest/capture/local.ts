// Captures in this machine's Chrome (local development and the CLI): no browser download needed.
import type { Capturer } from './index.ts'
import { capturePage } from './page.ts'

export const localCapturer: Capturer = {
  async capture(url, options) {
    const { chromium } = await import('playwright-core')
    const browser = await chromium.launch({ channel: 'chrome', headless: true })
    try {
      return await capturePage(browser, url, options)
    } finally {
      await browser.close()
    }
  },
}
