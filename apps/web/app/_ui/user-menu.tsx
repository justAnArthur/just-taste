'use client'
import Avatar from '@justanarthur/modo-ui/components/data-display/avatar'
import Button from '@justanarthur/modo-ui/components/actions/button'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { authClient } from '@/auth/client'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map(part => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

export function UserMenu({ name, email }: { name: string; email: string }) {
  const router = useRouter()
  const [leaving, setLeaving] = useState(false)
  return (
    <div className="flex items-center gap-2">
      <Avatar size="compact" title={email}>
        <Avatar.Fallback>{initials(name || email)}</Avatar.Fallback>
      </Avatar>
      <Button
        variant="ghost"
        loading={leaving}
        className="jt-control px-3"
        onClick={async () => {
          setLeaving(true)
          await authClient.signOut()
          router.push('/')
          router.refresh()
        }}
      >
        Sign out
      </Button>
    </div>
  )
}
