// Stub: the pipeline agent implements discovery, judging, tagging, embedding and saving here.
import type { Saves } from '@just-taste/core'

const notYet = (): never => {
  throw new Error('saves are not implemented yet')
}

export const saves: Saves = {
  saveUrl: async () => notYet(),
  saveUpload: async () => notYet(),
}
