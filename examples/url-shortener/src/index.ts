import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from '@hono/node-server/serve-static'

// In-memory store
interface UrlEntry {
  code: string
  originalUrl: string
  clicks: number
  createdAt: string
}

const urls = new Map<string, UrlEntry>()

// Generate a random short code
function generateCode(length = 6): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let result = ''
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

const app = new Hono()

// Enable CORS
app.use('/api/*', cors())

// API: Create a short URL
app.post('/api/shorten', async (c) => {
  const body = await c.req.json<{ url: string }>()
  const { url } = body

  if (!url) {
    return c.json({ error: 'URL is required' }, 400)
  }

  // Basic URL validation
  try {
    new URL(url)
  } catch {
    return c.json({ error: 'Invalid URL format' }, 400)
  }

  const code = generateCode()
  const entry: UrlEntry = {
    code,
    originalUrl: url,
    clicks: 0,
    createdAt: new Date().toISOString(),
  }
  urls.set(code, entry)

  return c.json({
    code,
    shortUrl: `/r/${code}`,
    originalUrl: url,
    clicks: 0,
  }, 201)
})

// API: List all URLs
app.get('/api/urls', (c) => {
  const all = Array.from(urls.values()).map((entry) => ({
    code: entry.code,
    shortUrl: `/r/${entry.code}`,
    originalUrl: entry.originalUrl,
    clicks: entry.clicks,
    createdAt: entry.createdAt,
  }))
  return c.json(all)
})

// API: Get info for a specific short URL
app.get('/api/urls/:code', (c) => {
  const code = c.req.param('code')
  const entry = urls.get(code)
  if (!entry) {
    return c.json({ error: 'Not found' }, 404)
  }
  return c.json({
    code: entry.code,
    shortUrl: `/r/${entry.code}`,
    originalUrl: entry.originalUrl,
    clicks: entry.clicks,
    createdAt: entry.createdAt,
  })
})

// Redirect: Visit short URL -> redirect to original
app.get('/r/:code', (c) => {
  const code = c.req.param('code')
  const entry = urls.get(code)
  if (!entry) {
    return c.text('Short URL not found', 404)
  }
  entry.clicks++
  return c.redirect(entry.originalUrl, 302)
})

// Serve static frontend
app.use('/*', serveStatic({ root: './public' }))

const port = 3000
console.log(`URL Shortener running at http://localhost:${port}`)

serve({
  fetch: app.fetch,
  port,
})
