'use client'
// One-field form for naming a collection: creating a new one, or renaming (with `id`).
import Button from '@justanarthur/modo-ui/components/actions/button'
import Input from '@justanarthur/modo-ui/components/inputs/input'
import { useActionState } from 'react'
import { createCollectionAction, renameCollectionAction } from '../_actions/collections.ts'

export function NameForm({ id, name, label, submit }: { id?: string; name?: string; label: string; submit: string }) {
  const [result, action, pending] = useActionState(id ? renameCollectionAction : createCollectionAction, {})
  return (
    <form action={action} className="flex flex-col gap-1">
      <div className="flex gap-2">
        {id && <input type="hidden" name="id" value={id} />}
        <Input
          name="name"
          variant="bordered"
          required
          defaultValue={name}
          placeholder={label}
          aria-label={label}
          className="jt-control w-full min-w-0 sm:w-64"
        />
        <Button type="submit" loading={pending} className="jt-control shrink-0 px-4">
          {submit}
        </Button>
      </div>
      {result.error && <p className="jt-small text-destructive">{result.error}</p>}
    </form>
  )
}
