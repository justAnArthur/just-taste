'use client'
// Paste a URL, or drag / pick an image; either with an optional note.
import Button from '@justanarthur/modo-ui/components/actions/button'
import Input from '@justanarthur/modo-ui/components/inputs/input'
import Textarea from '@justanarthur/modo-ui/components/inputs/textarea'
import Image from 'next/image'
import { type DragEvent, useActionState, useRef, useState } from 'react'
import type { FormResult } from '../_actions/session.ts'
import { saveUploadAction, saveUrlAction } from '../_actions/saves.ts'

/** next.config.ts raises the server action body limit to 10 MB. */
const MAX_UPLOAD = 10 * 1024 * 1024

function Result({ result, done }: { result: FormResult; done: string }) {
  if (result.error)
    return (
      <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 jt-small text-destructive">
        {result.error}
      </p>
    )
  if (result.ok)
    return (
      <p role="status" className="jt-small text-muted-foreground">
        {done}
      </p>
    )
  return null
}

export function SaveForm() {
  const [urlResult, saveUrl, savingUrl] = useActionState(saveUrlAction, {})
  const [uploadResult, saveUpload, uploading] = useActionState(saveUploadAction, {})
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [tooBig, setTooBig] = useState(false)
  const picker = useRef<HTMLInputElement>(null)

  const pick = (picked: File | undefined) => {
    if (!picked || !picked.type.startsWith('image/')) return
    setTooBig(picked.size > MAX_UPLOAD)
    setFile(picked)
    setPreview(previous => {
      if (previous) URL.revokeObjectURL(previous)
      return URL.createObjectURL(picked)
    })
    // Keep the dropped file in the form's own input so the action receives it.
    if (picker.current) {
      const transfer = new DataTransfer()
      transfer.items.add(picked)
      picker.current.files = transfer.files
    }
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    pick(event.dataTransfer.files[0])
  }

  return (
    <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
      <form action={saveUrl} className="flex flex-col gap-2">
        <label htmlFor="save-url" className="jt-label weight-medium">
          Save a link
        </label>
        <Input
          id="save-url"
          name="url"
          type="url"
          variant="bordered"
          required
          className="jt-control"
          placeholder="https://… or an x.com / pinterest / dribbble link"
        />
        <Textarea name="note" variant="bordered" minRows={1} maxRows={4} placeholder="Note (optional)" aria-label="Note for the link" />
        <div className="flex items-center justify-between gap-2">
          <Result result={urlResult} done="Saved. It’s at the top of your saves." />
          <Button type="submit" loading={savingUrl} className="jt-control ml-auto px-4">
            Save link
          </Button>
        </div>
      </form>

      <form action={saveUpload} className="flex flex-col gap-2">
        <span className="jt-label weight-medium">Save an image</span>
        <div
          onDragOver={event => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex min-h-24 items-center gap-3 rounded-md border border-dashed p-3 transition ${dragging ? 'border-foreground bg-muted' : 'border-border'}`}
        >
          {preview ? <Image src={preview} alt="" width={64} height={64} unoptimized className="size-16 rounded object-cover" /> : null}
          <div className="flex min-w-0 flex-1 flex-col gap-1 jt-small text-muted-foreground">
            <span className="truncate">{file ? file.name : 'Drop an image here, or'}</span>
            <Button type="button" variant="outline" className="jt-control self-start" onClick={() => picker.current?.click()}>
              {file ? 'Pick another' : 'Pick a file'}
            </Button>
          </div>
          <input
            ref={picker}
            type="file"
            name="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-label="Image file"
            onChange={event => pick(event.target.files?.[0])}
          />
        </div>
        <Textarea name="note" variant="bordered" minRows={1} maxRows={4} placeholder="Note (optional)" aria-label="Note for the image" />
        <div className="flex items-center justify-between gap-2">
          {tooBig ? (
            <p role="alert" className="jt-small text-destructive">
              That image is over 10 MB; save it from its link instead.
            </p>
          ) : (
            <Result result={uploadResult} done="Saved. It’s at the top of your saves." />
          )}
          <Button type="submit" loading={uploading} disabled={!file || tooBig} className="jt-control ml-auto px-4">
            Save image
          </Button>
        </div>
      </form>
    </div>
  )
}
