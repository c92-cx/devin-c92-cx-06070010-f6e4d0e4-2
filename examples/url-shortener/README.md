# URL Shortener — Hono Example

A simple URL shortener API with a frontend, built with [Hono](https://hono.dev).

## Features

- **Create** short URLs via `POST /api/shorten`
- **Redirect** via `GET /r/:code` (increments click count)
- **Track clicks** via `GET /api/urls` or `GET /api/urls/:code`
- Simple HTML/JS frontend

## Getting Started

```bash
# Install dependencies
npm install

# Start dev server (with hot reload)
npm run dev

# Or start without hot reload
npm start
```

Open http://localhost:3000 in your browser.

## API

### POST /api/shorten

Create a short URL.

```json
// Request
{ "url": "https://example.com/some-long-url" }

// Response 201
{
  "code": "Ab3xYz",
  "shortUrl": "/r/Ab3xYz",
  "originalUrl": "https://example.com/some-long-url",
  "clicks": 0
}
```

### GET /r/:code

Redirects (302) to the original URL. Increments click count.

### GET /api/urls

List all shortened URLs with click counts.

### GET /api/urls/:code

Get info for a specific short URL.
