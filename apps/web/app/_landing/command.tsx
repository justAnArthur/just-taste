'use client'
// A shell command (or a URL) to copy in one click. Tinted from the text colour, so it sits on the page's ground and on
// the inverted field alike.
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
    <div
      className="flex min-h-12 min-w-0 items-center gap-3 rounded-lg pl-4 pr-1.5 text-[1rem]"
      style={{ background: 'color-mix(in oklab, currentColor 7%, transparent)' }}
    >
      {prompt && (
        <span aria-hidden className="select-none font-mono opacity-50">
          {prompt}
        </span>
      )}
      <code className="min-w-0 flex-1 whitespace-pre-wrap break-words bg-transparent py-3 font-mono [color:inherit]">{text}</code>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? `Copied ${label}` : `Copy ${label}`}
        className="h-9 shrink-0 rounded-md px-3 text-[0.875rem] weight-medium outline-none transition-colors duration-150 hover:bg-[color-mix(in_oklab,currentColor_10%,transparent)] focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  )
}
