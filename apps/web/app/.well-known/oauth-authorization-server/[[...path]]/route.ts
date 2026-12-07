// OAuth discovery at the origin's root, where MCP clients look for it; the auth plugin builds the document.
import { auth } from '@/auth'

const handle = async (request: Request) => (await auth()).handler(request)

export { handle as GET, handle as HEAD }
