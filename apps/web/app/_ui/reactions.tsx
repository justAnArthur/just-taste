'use client'
// Like / dislike: one press sets it, the same press again takes it back. Optimistic; the server has the last word.
import Button from '@justanarthur/modo-ui/components/actions/button'
import { useIcon } from '@justanarthur/modo-ui/lib/icon-context'
import { useState, useTransition } from 'react'
import type { ReactionValue } from '@/reactions'
import { toggleReaction } from '../_actions/reactions.ts'

export function Reactions({ itemId, initial }: { itemId: string; initial: ReactionValue | 0 }) {
  const [value, setValue] = useState(initial)
  const [, start] = useTransition()
  const Heart = useIcon('heart')
  const Hide = useIcon('eye-off')

  const press = (pressed: ReactionValue) =>
    start(async () => {
      const before = value
      setValue(value === pressed ? 0 : pressed)
      try {
        setValue(await toggleReaction(itemId, pressed))
      } catch (error) {
        console.error(error)
        setValue(before)
      }
    })

  return (
    <div className="flex gap-2">
      <Button variant={value === 1 ? 'primary' : 'outline'} size="compact" leadingIcon={Heart} aria-pressed={value === 1} onClick={() => press(1)}>
        Like
      </Button>
      <Button variant={value === -1 ? 'primary' : 'outline'} size="compact" leadingIcon={Hide} aria-pressed={value === -1} onClick={() => press(-1)}>
        Not for me
      </Button>
    </div>
  )
}
