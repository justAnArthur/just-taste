'use client'
// A shell command (or a URL) to copy in one click: the landing page's ways in are things to paste, not to read.
import { useState } from 'react'

export function Command({ text, prompt = '$', label }: { text: string; prompt?: string; label: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch (error) {
      // No clipboard (insecure origin, denied permission): the text stays selectable.
      console.warn('copy failed', error)
    }
  }

  return (
    <div className="flex min-w-0 items-center gap-3 rounded-lg border border-border bg-muted/60 py-2 pl-3.5 pr-2 font-mono text-caption">
      {prompt && (
        <span aria-hidden className="select-none text-muted-foreground">
          {prompt}
        </span>
      )}
      <code className="min-w-0 flex-1 bg-transparent p-0 overflow-x-auto whitespace-nowrap [scrollbar-width:none]">{text}</code>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${label}`}
        className="shrink-0 rounded-md px-2 py-1 font-sans text-micro uppercase tracking-wide text-muted-foreground outline-none transition hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  )
}
