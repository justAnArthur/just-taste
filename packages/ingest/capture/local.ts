// Captures in this machine's Chrome (local development and the CLI): no browser download needed.
import type { Capturer } from './index.ts'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { capturePage } from './page.ts'

export const localCapturer: Capturer = {
  async capture(url, options) {
    const { chromium } = await import('playwright-core')
    const browser = await chromium.launch({ channel: 'chrome', headless: true })
    try {
      return await capturePage(browser, url, options, { mkdtemp, readFile, rm, tmpdir, join })
    } finally {
      await browser.close()
    }
  },
}
