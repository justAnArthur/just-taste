// The models, through AI Gateway: triage (cheap), the judge, the tagger and the embedder.
import { brandName, type Captured, EMBEDDING_DIMENSIONS, type Embedder, env, type Item, type Judge, type Tagger, Tags, Verdict } from '@just-taste/core'
import { forModel } from '@just-taste/ingest'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { embed, type FilePart, generateText, type LanguageModel, Output, type TextPart } from 'ai'
import { z } from 'zod'

/** Vision models read JPEG/PNG/WebP, not every format we store, and not 8000px pages: send the top, as JPEG. */
const picture = async (bytes: Uint8Array, maxHeight = 2048): Promise<FilePart> => ({
  type: 'file',
  mediaType: 'image/jpeg',
  data: await forModel(bytes, { maxHeight }),
})

/** The pictures of a capture a model looks at: the page (or post), and the phone layout when there is one. */
async function pictures(captured: Captured): Promise<FilePart[]> {
  const { mobile } = captured
  return [await picture(captured.image.bytes), ...(mobile ? [await picture(mobile.bytes, 1_688)] : [])]
}

/** A model id from the environment: `zai:<id>` goes to Z.ai, anything else to AI Gateway. */
export function languageModel(id: string): LanguageModel {
  if (!id.startsWith('zai:')) return id
  const { ZAI_API_KEY, ZAI_BASE_URL } = env()
  if (!ZAI_API_KEY) throw new Error(`${id} needs ZAI_API_KEY`)
  return createOpenAICompatible({ name: 'zai', baseURL: ZAI_BASE_URL, apiKey: ZAI_API_KEY, supportsStructuredOutputs: true }).chatModel(id.slice('zai:'.length))
}

const Triage = z.object({
  real: z.boolean().describe('true for a real, designed website or design work; false for a parked domain, error page, login wall, or blank/broken page'),
  blocked: z.boolean().describe('true when the screenshot is a bot check, CAPTCHA, firewall block or access-denied page shown instead of the site'),
  reason: z.string().describe('one short sentence'),
})
export type Triage = z.infer<typeof Triage>

/** A cheap first look: is this a real, designed page at all? */
export async function triage(captured: Captured): Promise<Triage> {
  const { output } = await generateText({
    model: languageModel(env().MODEL_TRIAGE),
    output: Output.object({ schema: Triage }),
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: `Screenshot of ${captured.sourceUrl ?? 'an upload'} ("${captured.title}"). Is this a real, designed website (not a parked or for-sale domain, an error page, a login wall, a cookie wall covering everything, or a blank page)?`,
          },
          await picture(captured.image.bytes, 1_600),
        ],
      },
    ],
  })
  return output
}

const describe = (item: Item) =>
  `- "${item.title}"${item.tags.styles.length ? ` [${item.tags.styles.join(', ')}]` : ''}${item.description ? `: ${item.description}` : ''}`

/** Example images only when the model can fetch them (Blob URLs); local `/media/…` paths are described in words only. */
const exampleImages = (items: Item[]): FilePart[] =>
  items
    .filter(item => item.imageUrl?.startsWith('https://'))
    .slice(0, 2)
    .map(item => ({ type: 'file', mediaType: 'image', data: new URL(item.imageUrl as string) }))

export const judge: Judge = {
  async judge(captured, { rubric, liked, disliked }) {
    const content: (TextPart | FilePart)[] = [
      {
        type: 'text',
        text: [
          `Judge this capture: ${captured.title} (${captured.sourceUrl ?? 'upload'}, ${captured.platform}).`,
          captured.hints?.fonts?.length ? `Fonts: ${captured.hints.fonts.join(', ')}.` : '',
          liked.length ? `The editors liked:\n${liked.map(describe).join('\n')}` : '',
          disliked.length ? `The editors disliked:\n${disliked.map(describe).join('\n')}` : '',
          'The first image is the desktop page (top part); a second one, if present, is the phone layout. Score 0–10 against the rubric.',
        ]
          .filter(Boolean)
          .join('\n\n'),
      },
      ...(await pictures(captured)),
    ]
    const likedPictures = exampleImages(liked)
    const dislikedPictures = exampleImages(disliked)
    if (likedPictures.length) content.push({ type: 'text', text: 'Liked examples:' }, ...likedPictures)
    if (dislikedPictures.length) content.push({ type: 'text', text: 'Disliked examples:' }, ...dislikedPictures)
    const { output } = await generateText({
      model: languageModel(env().MODEL_JUDGE),
      instructions: `You are the judge of just-taste, a library of exceptionally well-designed websites and design work. Be strict: most of the web is average, and average scores below 6.\n\n${rubric}`,
      output: Output.object({ schema: Verdict }),
      messages: [{ role: 'user', content }],
    })
    return output
  },
}

const Tagged = z.object({
  title: z.string().describe('A short name: the brand or product for a site ("Linear"), else what the image shows'),
  description: z
    .string()
    .describe(
      '2–4 sentences describing the visual design: layout, type, colour, imagery, mood, notable details. Written for search: "a look", not marketing copy.',
    ),
  tags: Tags,
})

export const tagger: Tagger = {
  async tag(captured) {
    const { output } = await generateText({
      model: languageModel(env().MODEL_JUDGE),
      output: Output.object({ schema: Tagged }),
      instructions:
        'You tag design references for a searchable library. Use only the allowed values for styles, section and motion. Pick 1–5 styles. Keywords are concrete visual traits ("bento grid", "serif headline", "noise texture", "oversized type"), lowercase.',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: [
                `Tag this ${captured.platform === 'web' ? 'website' : `${captured.platform} image`}: "${captured.title}" (${captured.sourceUrl ?? 'upload'}).`,
                captured.hints?.fonts?.length ? `Fonts in use: ${captured.hints.fonts.join(', ')}.` : '',
                captured.hints?.framework ? `Built with ${captured.hints.framework}.` : '',
                captured.video ? 'It has scroll-driven motion (a recording exists).' : '',
              ]
                .filter(Boolean)
                .join(' '),
            },
            ...(await pictures(captured)),
          ],
        },
      ],
    })
    // What the page itself said beats what the model guesses from pixels.
    const hints = captured.hints ?? {}
    return {
      // Models sometimes hand back the page title; a site is named by its brand.
      title: captured.platform === 'web' ? brandName(output.title, captured.sourceUrl) : output.title,
      description: output.description,
      tags: Tags.parse({
        ...output.tags,
        palette: hints.palette?.length ? hints.palette : output.tags.palette,
        fonts: hints.fonts?.length ? hints.fonts : output.tags.fonts,
        framework: hints.framework ?? output.tags.framework,
      }),
    }
  },
}

/** Thrown when MODEL_EMBED can't embed pictures through the gateway: callers embed the description instead. */
export class ImageEmbeddingUnsupported extends Error {}

/** The gateway's multimodal embedding models, and how each takes an image. */
const imageOptions = (model: string, data: string, mimeType: string) =>
  /^google\/gemini-embedding-2/.test(model) ? { google: { content: [[{ inlineData: { mimeType, data } }]] } } : null

export const supportsImageEmbedding = (model = env().MODEL_EMBED) => imageOptions(model, '', '') !== null

function checked(embedding: number[]): number[] {
  if (embedding.length !== EMBEDDING_DIMENSIONS)
    throw new Error(`MODEL_EMBED returned ${embedding.length} dimensions, the database holds ${EMBEDDING_DIMENSIONS}`)
  return embedding
}

export const embedder: Embedder = {
  async text(text) {
    const { embedding } = await embed({ model: env().MODEL_EMBED, value: text.slice(0, 8_000), dimensions: EMBEDDING_DIMENSIONS })
    return checked(embedding)
  },
  async image(bytes) {
    const model = env().MODEL_EMBED
    const jpeg = Buffer.from(await forModel(bytes, { maxHeight: 1_600 })).toString('base64')
    const providerOptions = imageOptions(model, jpeg, 'image/jpeg')
    if (!providerOptions) throw new ImageEmbeddingUnsupported(`${model} embeds text only through AI Gateway`)
    const { embedding } = await embed({ model, value: '', dimensions: EMBEDDING_DIMENSIONS, providerOptions })
    return checked(embedding)
  },
}

export const embedText = (text: string) => embedder.text(text)

/** Words a description embedding is made from: the look in words, when the image itself can't be embedded. */
export const lookInWords = (tagged: { title: string; description: string; tags: Tags }) =>
  [tagged.title, tagged.description, tagged.tags.styles.join(', '), tagged.tags.keywords.join(', '), tagged.tags.section ?? ''].filter(Boolean).join('\n')

/** The look vector: the image when the model can, else its description in the same space (both columns then hold text vectors). */
export async function embedLook(image: Captured['image'], words: string): Promise<number[]> {
  try {
    return await embedder.image(image.bytes, image.contentType)
  } catch (error) {
    if (!(error instanceof ImageEmbeddingUnsupported)) throw error
    return embedder.text(words)
  }
}
