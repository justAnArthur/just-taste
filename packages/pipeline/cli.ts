// The curator by hand: `bun packages/pipeline/cli.ts seed [n] | discover | curate <url> | daily | prune | recapture`.
import { env } from '@just-taste/core'
import { db, schema } from '@just-taste/db'
import { curateOne, type Outcome, pendingCandidates } from './curate.ts'
import { defaultRubric, seeds } from './data/index.ts'
import { addCandidates, candidateHomepage, discover } from './discover.ts'
import { mediaStore } from './media.ts'
import { runDaily } from './run.ts'
import { pruneSections, requeueSites } from './store.ts'

const print = (outcome: Outcome) =>
  console.log(
    `${outcome.status.padEnd(9)} ${outcome.score === undefined ? '   ' : outcome.score.toFixed(1)}  ${outcome.url}${outcome.reason ? `\n          ${outcome.reason}` : ''}`,
  )

async function curateEach(urls: string[]) {
  for (const url of urls) {
    try {
      print(await curateOne(url))
    } catch (error) {
      print({ url, status: 'failed', reason: (error as Error).message })
    }
  }
}

const [command, argument] = process.argv.slice(2)
const database = await db()

switch (command) {
  case 'seed': {
    // The default rubric becomes version 1, so admins edit a row rather than a file.
    await database
      .insert(schema.rubric)
      .values({ version: 1, body: await defaultRubric() })
      .onConflictDoNothing()
    const added = await addCandidates(
      database,
      (await seeds()).flatMap(url => candidateHomepage(url) ?? []),
      'seed',
    )
    const pending = await pendingCandidates(database, argument ? Number(argument) : env().PIPELINE_DAILY_LIMIT)
    console.log(`${added} new seed candidates; curating ${pending.length}`)
    await curateEach(pending.map(candidate => candidate.url))
    break
  }
  case 'discover':
    console.log(await discover(database))
    break
  case 'curate':
    if (!argument) throw new Error('usage: cli.ts curate <url>')
    await curateEach([argument])
    break
  case 'daily': {
    // Outcomes print as they land, so a long run shows its progress.
    const run = await runDaily({ onOutcome: print })
    console.log(run.discovered, `${run.outcomes.length} curated`)
    break
  }
  case 'prune': {
    const removed = await pruneSections(database)
    for (const { title, reason } of removed) console.log(`removed  ${title}: ${reason}`)
    console.log(`${removed.length} sections removed`)
    break
  }
  case 'recapture': {
    // The next daily run captures, judges and tags them again.
    const urls = await requeueSites(database, mediaStore())
    for (const url of urls) console.log(`requeued ${url}`)
    console.log(`${urls.length} sites requeued`)
    break
  }
  default:
    console.log('usage: bun packages/pipeline/cli.ts seed [n] | discover | curate <url> | daily | prune | recapture')
    process.exitCode = 1
}

// The database and the gateway client keep handles open; a finished run should end.
process.exit()
