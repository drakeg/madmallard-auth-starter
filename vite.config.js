import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// Serves /api from the same dev server, so `npm run dev` is the whole app.
const api = (mode) => ({
  name: 'app-api',
  async configureServer(server) {
    for (const [k, v] of Object.entries(loadEnv(mode, process.cwd(), ''))) process.env[k] ??= v
    const [{ createApi }, { nodeHandler }, { default: config }] = await Promise.all([import('./server/api.js'), import('./server/node.js'), import('./server.config.js')])
    const handler = nodeHandler(createApi(config))
    server.middlewares.use((req, res, next) => (req.url.startsWith('/api/') ? handler(req, res).catch(next) : next()))
  },
})

export default defineConfig(({ mode }) => ({ plugins: [react(), api(mode)] }))
