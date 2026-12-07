// Where `upload_image`'s curl command sends the file: a one-time signed link that saves it for that user.
import { db } from '@just-taste/db'
import { saves } from '@just-taste/pipeline'
import { auth } from '@/auth'
import { receiveUpload } from '@/mcp/upload'

export const dynamic = 'force-dynamic'

async function handle(request: Request, { params }: { params: Promise<{ token: string }> }): Promise<Response> {
  const [{ token }, a, database] = await Promise.all([params, auth(), db()])
  return receiveUpload(request, token, { database, saves, secret: a.options.secret })
}

export { handle as POST, handle as PUT }
