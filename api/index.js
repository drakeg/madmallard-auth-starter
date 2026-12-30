// Vercel entry point. vercel.json sends every /api/* request here.
import config from '../server.config.js'
import { createApi } from '../server/api.js'

const handle = createApi(config)
const run = (request) => handle(request, { ip: request.headers.get('x-real-ip') || 'unknown' })
export const GET = run
export const POST = run
