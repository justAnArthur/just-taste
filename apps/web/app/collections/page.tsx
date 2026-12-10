// Your collections: make one, open one.
import EmptyState from '@justanarthur/modo-ui/components/feedback/empty-state'
import { db } from '@just-taste/db'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { collectionsOf } from '@/collections'
import { currentViewer } from '../_actions/session.ts'
import { NameForm } from './name-form.tsx'

export const metadata: Metadata = { title: 'Collections' }

export default async function Collections() {
  const user = await currentViewer()
  if (!user) redirect('/sign-in?next=/collections')
  const collections = await collectionsOf(await db(), user.id)
  return (
    <main className="flex flex-col gap-6 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-title weight-semibold">Collections</h1>
        <NameForm label="New collection" submit="Create" />
      </div>
      {collections.length ? (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
          {collections.map(collection => (
            <li key={collection.id}>
              <Link
                href={`/c/${collection.id}`}
                className="group flex flex-col gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <span className="relative block aspect-[4/3] overflow-hidden rounded-lg bg-muted">
                  {collection.cover && (
                    <Image
                      src={collection.cover}
                      alt=""
                      fill
                      quality={90}
                      sizes="(min-width: 1536px) 16vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                      className="object-cover object-top transition group-hover:scale-102"
                    />
                  )}
                </span>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-body weight-medium">{collection.name}</span>
                  <span className="text-caption text-muted-foreground">{collection.count}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState className="py-16" title="No collections yet" description="Make one here, or add an item to a new collection from its page." />
      )}
    </main>
  )
}
