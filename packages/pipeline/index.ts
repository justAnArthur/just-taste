// The curator (discover → capture → judge → tag/embed → publish) and saves.
export { embedder, embedText, judge, supportsImageEmbedding, tagger, triage } from './ai.ts'
export { adminReactions, adminSaves, curateOne, currentRubric, decide, defaultDeps, findDuplicate, type Outcome, pendingCandidates } from './curate.ts'
export { defaultRubric } from './data/index.ts'
export { addCandidates, candidateHomepage, discover, normalizeUrl } from './discover.ts'
export { isSafeKey, localMediaRoot, mediaPath, mediaStore } from './media.ts'
export { type DailyRun, runDaily } from './run.ts'
export { createSaves, saves } from './saves.ts'
export { pruneSections, readMedia } from './store.ts'
