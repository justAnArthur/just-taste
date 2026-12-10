'use client'
// The Judge's scale, 0 to 10: one mark per published site, stacked in tenths, with the review and publish lines. The
// empty stretch left of 7.5 is the point. On first view the marks rise into place once; without script or with reduced
// motion they are simply there.
import { useEffect, useRef, useState } from 'react'

interface ScaleProps {
  scores: number[]
  reviewAt: number
  publishAt: number
}

/** The stacks' full height: a tall tenth packs its marks tighter instead of growing the chart. */
const HEIGHT = 136

export function ScoreScale({ scores, reviewAt, publishAt }: ScaleProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'still' | 'armed' | 'shown'>('still')

  useEffect(() => {
    const node = ref.current
    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setState('armed')
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setState('shown')
          observer.disconnect()
        }
      },
      { threshold: 0.4 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  // Each mark's place: its tenth along the scale, its height in that tenth's stack.
  const counts = new Map<number, number>()
  const marks = scores.map(score => {
    const tenth = Math.round(score * 10)
    const level = counts.get(tenth) ?? 0
    counts.set(tenth, level + 1)
    return { tenth, level }
  })
  const tallest = Math.max(1, ...counts.values())
  const step = Math.min(8, HEIGHT / tallest)
  const mark = step > 4 ? step - 2 : Math.max(1, step - 0.5)
  const at = (value: number) => `${value * 10}%`

  return (
    <figure className="flex flex-col gap-3">
      <div
        ref={ref}
        className="relative"
        style={{ height: HEIGHT }}
        role="img"
        aria-label={`${scores.length} published sites, scored from ${scores[0]} to ${scores.at(-1)} out of 10`}
      >
        {/* The two bands nothing published can sit in: dropped, and waiting for an admin. */}
        <span aria-hidden className="absolute bottom-0 top-0 left-0 bg-muted" style={{ width: at(reviewAt) }} />
        <span aria-hidden className="absolute bottom-0 top-0 bg-muted/50" style={{ left: at(reviewAt), width: at(publishAt - reviewAt) }} />
        <span aria-hidden className="absolute bottom-0 top-0 w-0.5 bg-foreground" style={{ left: at(publishAt) }} />
        {marks.map(({ tenth, level }, index) => (
          <span
            key={index}
            aria-hidden
            className="absolute rounded-[1px] bg-foreground"
            style={{
              left: `calc(${tenth}% - 0.45%)`,
              width: '0.9%',
              height: mark,
              bottom: level * step,
              opacity: state === 'armed' ? 0 : 1,
              transform: state === 'armed' ? 'translateY(16px)' : 'none',
              transition: 'opacity 600ms cubic-bezier(0.22, 1, 0.36, 1), transform 600ms cubic-bezier(0.22, 1, 0.36, 1)',
              transitionDelay: state === 'shown' ? `${Math.max(0, tenth - 70) * 12 + Math.round((level / tallest) * 240)}ms` : '0ms',
            }}
          />
        ))}
      </div>
      <div aria-hidden className="relative h-5 border-t border-foreground text-[0.875rem] tabular-nums text-muted-foreground">
        {Array.from({ length: 11 }, (_, n) => (
          <span key={n} className="absolute top-1.5 -translate-x-1/2 first:translate-x-0 last:-translate-x-full" style={{ left: at(n) }}>
            {n}
          </span>
        ))}
      </div>
      <figcaption className="grid gap-x-6 gap-y-1 text-[0.875rem] leading-snug sm:grid-cols-3">
        <span>
          <span className="weight-medium">Under {reviewAt}</span> <span className="text-muted-foreground">dropped, never shown</span>
        </span>
        <span>
          <span className="weight-medium">
            {reviewAt} to {publishAt}
          </span>{' '}
          <span className="text-muted-foreground">waits for an admin</span>
        </span>
        <span>
          <span className="weight-medium">{publishAt} and up</span> <span className="text-muted-foreground">published, one mark each</span>
        </span>
      </figcaption>
    </figure>
  )
}
