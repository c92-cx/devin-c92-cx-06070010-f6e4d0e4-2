# Migrating from Express to Fastify

This guide helps Express users migrate their applications to Fastify. It
covers common Express patterns and shows their Fastify equivalents with
code examples.

## Why Migrate?

Fastify offers significant advantages over Express:

- **Performance**: Fastify is significantly faster than Express, handling
  more requests per second with lower overhead.
- **Schema-based validation**: Built-in request/response validation using
  JSON Schema, with automatic serialization.
- **Logging**: Integrated, high-performance logging via
  [Pino](https://github.com/pinojs/pino).
- **Plugin system**: A powerful encapsulation model that avoids dependency
  hell and keeps your code well-organized.
- **TypeScript**: First-class TypeScript support.
- **Developer experience**: Detailed error messages and a rich ecosystem.

## Application Setup

### Express

```js
const express = require('express')
const app = express()

app.listen(3000, () => {
  console.log('Server listening on port 3000')
})
```

### Fastify

```js
const fastify = require('fastify')({ logger: true })

fastify.listen({ port: 3000 }, (err, address) => {
  if (err) {
    fastify.log.error(err)
    process.exit(1)
  }
})
```

Or with async/await:

```js
import Fastify from 'fastify'

const fastify = Fastify({ logger: true })

try {
  await fastify.listen({ port: 3000 })
} catch (err) {
  fastify.log.error(err)
  process.exit(1)
}
```

## Routing

### Basic Routes

#### Express

```js
app.get('/', (req, res) => {
  res.json({ hello: 'world' })
})

app.post('/users', (req, res) => {
  const user = req.body
  // ... create user
  res.status(201).json(user)
})
```

#### Fastify

```js
fastify.get('/', (request, reply) => {
  return { hello: 'world' }
})

fastify.post('/users', (request, reply) => {
  const user = request.body
  // ... create user
  reply.code(201)
  return user
})
```

> ℹ️ Note:
> In Fastify, you can return the response body directly from the handler.
> Fastify automatically serializes objects to JSON.

### Route Parameters

#### Express

```js
app.get('/users/:id', (req, res) => {
  const { id } = req.params
  res.json({ id })
})
```

#### Fastify

```js
fastify.get('/users/:id', (request, reply) => {
  const { id } = request.params
  return { id }
})
```

### Query Strings

#### Express

```js
app.get('/search', (req, res) => {
  const { q, page } = req.query
  res.json({ q, page })
})
```

#### Fastify

```js
fastify.get('/search', {
  schema: {
    querystring: {
      type: 'object',
      properties: {
        q: { type: 'string' },
        page: { type: 'integer' }
      }
    }
  }
}, (request, reply) => {
  const { q, page } = request.query
  return { q, page }
})
```

> ℹ️ Note:
> In Fastify, you can define a JSON Schema for your query parameters.
> This provides automatic validation and type coercion.

## Middleware

Express relies heavily on middleware for cross-cutting concerns. Fastify
replaces this pattern with [Hooks](../Reference/Hooks.md) and
[Plugins](../Reference/Plugins.md).

### Application-Level Middleware

#### Express

```js
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`)
  next()
})
```

#### Fastify

```js
fastify.addHook('onRequest', (request, reply, done) => {
  request.log.info({ url: request.url, method: request.method })
  done()
})
```

Or with async/await:

```js
fastify.addHook('onRequest', async (request, reply) => {
  request.log.info({ url: request.url, method: request.method })
})
```

### Route-Specific Middleware

#### Express

```js
const authenticate = (req, res, next) => {
  const token = req.headers.authorization
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  req.user = verifyToken(token)
  next()
}

app.get('/profile', authenticate, (req, res) => {
  res.json(req.user)
})
```

#### Fastify

```js
const authenticate = async (request, reply) => {
  const token = request.headers.authorization
  if (!token) {
    reply.code(401)
    throw new Error('Unauthorized')
  }
  request.user = verifyToken(token)
}

fastify.get('/profile', {
  preHandler: [authenticate]
}, (request, reply) => {
  return request.user
})
```

### Using Express Middleware in Fastify

If you need to use existing Express middleware during migration, you can
use [`@fastify/express`](https://github.com/fastify/fastify-express) or
[`@fastify/middie`](https://github.com/fastify/middie):

```js
await fastify.register(require('@fastify/express'))
fastify.use(require('cors')())
fastify.use(require('helmet')())
```

However, prefer native Fastify alternatives for best performance. See
[Middleware](../Reference/Middleware.md) for more information.

## Request and Reply Objects

### Express `req` → Fastify `request`

| Express | Fastify |
| --- | --- |
| `req.params` | `request.params` |
| `req.query` | `request.query` |
| `req.body` | `request.body` |
| `req.headers` | `request.headers` |
| `req.method` | `request.method` |
| `req.url` | `request.url` |
| `req.ip` | `request.ip` |
| `req.hostname` | `request.hostname` |
| `req.protocol` | `request.protocol` |
| `req.socket` | `request.socket` |

### Express `res` → Fastify `reply`

| Express | Fastify |
| --- | --- |
| `res.status(code)` | `reply.code(code)` |
| `res.set(header, value)` | `reply.header(header, value)` |
| `res.get(header)` | `reply.getHeader(header)` |
| `res.json(body)` | `reply.send(body)` or `return body` |
| `res.send(body)` | `reply.send(body)` or `return body` |
| `res.redirect(url)` | `reply.redirect(url)` |
| `res.type(type)` | `reply.type(type)` |

## Body Parsing

### Express

```js
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.post('/data', (req, res) => {
  res.json(req.body)
})
```

### Fastify

Fastify parses `application/json` and `text/plain` bodies automatically.
No additional setup is needed.

```js
fastify.post('/data', (request, reply) => {
  return request.body
})
```

For custom content types, use `addContentTypeParser`:

```js
fastify.addContentTypeParser(
  'application/x-www-form-urlencoded',
  { parseAs: 'string' },
  (req, body, done) => {
    const parsed = new URLSearchParams(body)
    done(null, Object.fromEntries(parsed))
  }
)
```

Or use
[`@fastify/formbody`](https://github.com/fastify/fastify-formbody)
for full form body support:

```js
await fastify.register(require('@fastify/formbody'))
```

## Error Handling

### Express

```js
// Route that throws
app.get('/error', (req, res, next) => {
  next(new Error('Something went wrong'))
})

// Error-handling middleware (must have 4 parameters)
app.use((err, req, res, next) => {
  console.error(err.stack)
  res.status(500).json({ error: err.message })
})
```

### Fastify

```js
// Route that throws
fastify.get('/error', (request, reply) => {
  throw new Error('Something went wrong')
})

// Custom error handler
fastify.setErrorHandler((error, request, reply) => {
  request.log.error(error)
  reply.code(error.statusCode || 500)
  return { error: error.message }
})
```

Fastify also supports
[`http-errors`](https://github.com/jshttp/http-errors) out of the box:

```js
const createError = require('http-errors')

fastify.get('/not-found', (request, reply) => {
  throw createError(404, 'Resource not found')
})
```

## Validation

Express requires external libraries (e.g., Joi, express-validator) for
request validation. Fastify has built-in validation using JSON Schema.

### Express (with a validation library)

```js
const { body, validationResult } = require('express-validator')

app.post('/users',
  body('email').isEmail(),
  body('name').isLength({ min: 3 }),
  (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() })
    }
    res.status(201).json(req.body)
  }
)
```

### Fastify (built-in JSON Schema validation)

```js
fastify.post('/users', {
  schema: {
    body: {
      type: 'object',
      required: ['email', 'name'],
      properties: {
        email: { type: 'string', format: 'email' },
        name: { type: 'string', minLength: 3 }
      }
    },
    response: {
      201: {
        type: 'object',
        properties: {
          email: { type: 'string' },
          name: { type: 'string' }
        }
      }
    }
  }
}, (request, reply) => {
  reply.code(201)
  return request.body
})
```

> ℹ️ Note:
> Fastify automatically returns a 400 error with detailed validation
> messages when the request does not match the schema. Response schemas
> also enable fast serialization.

## Route Organization

### Express (using Router)

```js
// routes/users.js
const router = require('express').Router()

router.get('/', (req, res) => {
  res.json([])
})

router.get('/:id', (req, res) => {
  res.json({ id: req.params.id })
})

module.exports = router

// app.js
const usersRouter = require('./routes/users')
app.use('/users', usersRouter)
```

### Fastify (using Plugins)

```js
// routes/users.js
async function usersRoutes (fastify, options) {
  fastify.get('/', (request, reply) => {
    return []
  })

  fastify.get('/:id', (request, reply) => {
    return { id: request.params.id }
  })
}

module.exports = usersRoutes

// app.js
fastify.register(require('./routes/users'), { prefix: '/users' })
```

Fastify plugins provide full encapsulation. Each plugin has its own
context, so decorators and hooks registered inside a plugin do not
affect sibling plugins. See the
[Plugins Guide](./Plugins-Guide.md) for details.

## Static Files

### Express

```js
app.use(express.static('public'))
app.use('/assets', express.static('files'))
```

### Fastify

```js
fastify.register(require('@fastify/static'), {
  root: path.join(__dirname, 'public')
})

// For a prefixed path
fastify.register(require('@fastify/static'), {
  root: path.join(__dirname, 'files'),
  prefix: '/assets/',
  decorateReply: false
})
```

See [`@fastify/static`](https://github.com/fastify/fastify-static)
for the full API.

## Template Rendering

### Express

```js
app.set('view engine', 'ejs')
app.set('views', './views')

app.get('/', (req, res) => {
  res.render('index', { title: 'Home' })
})
```

### Fastify

```js
fastify.register(require('@fastify/view'), {
  engine: { ejs: require('ejs') },
  root: './views'
})

fastify.get('/', (request, reply) => {
  return reply.view('index.ejs', { title: 'Home' })
})
```

See [`@fastify/view`](https://github.com/fastify/point-of-view)
for supported template engines.

## CORS

### Express

```js
const cors = require('cors')
app.use(cors({ origin: 'https://example.com' }))
```

### Fastify

```js
fastify.register(require('@fastify/cors'), {
  origin: 'https://example.com'
})
```

See [`@fastify/cors`](https://github.com/fastify/fastify-cors)
for the full API.

## Cookie and Session Handling

### Express

```js
const cookieParser = require('cookie-parser')
const session = require('express-session')

app.use(cookieParser())
app.use(session({
  secret: 'my-secret',
  resave: false,
  saveUninitialized: false
}))
```

### Fastify

```js
fastify.register(require('@fastify/cookie'), {
  secret: 'my-secret'
})

fastify.register(require('@fastify/session'), {
  secret: 'a-secret-with-minimum-length-of-32-characters'
})
```

See [`@fastify/cookie`](https://github.com/fastify/fastify-cookie)
and [`@fastify/session`](https://github.com/fastify/session) for
the full API.

## 404 Handling

### Express

```js
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' })
})
```

### Fastify

```js
fastify.setNotFoundHandler((request, reply) => {
  reply.code(404)
  return { error: 'Not Found' }
})
```

## Decorators (Extending Request/Response)

### Express

```js
// Attach properties via middleware
app.use((req, res, next) => {
  req.startTime = Date.now()
  next()
})
```

### Fastify

```js
fastify.decorateRequest('startTime', 0)

fastify.addHook('onRequest', (request, reply, done) => {
  request.startTime = Date.now()
  done()
})
```

> ℹ️ Note:
> In Fastify, decorators must be declared before use. This ensures
> consistency and enables V8 optimizations. See
> [Decorators](../Reference/Decorators.md) for more details.

## Logging

### Express

```js
const morgan = require('morgan')
app.use(morgan('combined'))
```

### Fastify

Fastify includes a high-performance logger (Pino) out of the box:

```js
const fastify = require('fastify')({ logger: true })

fastify.get('/', (request, reply) => {
  request.log.info('Processing request')
  return { hello: 'world' }
})
```

Each request automatically gets a unique request ID. For custom log
configuration, see [Logging](../Reference/Logging.md).

## Common Express Plugins → Fastify Equivalents

| Express | Fastify |
| --- | --- |
| `cors` | `@fastify/cors` |
| `helmet` | `@fastify/helmet` |
| `express.static` | `@fastify/static` |
| `express-session` | `@fastify/session` |
| `cookie-parser` | `@fastify/cookie` |
| `multer` | `@fastify/multipart` |
| `express-rate-limit` | `@fastify/rate-limit` |
| `compression` | `@fastify/compress` |
| `body-parser` | Built-in (JSON & text) |
| `express-validator` | Built-in (JSON Schema) |
| `morgan` | Built-in (Pino logger) |
| `passport` | `@fastify/passport` |
| `express-ws` | `@fastify/websocket` |

## Migration Strategy

1. **Incremental migration**: Use `@fastify/express` to run existing
   Express middleware during the transition period.
2. **Route by route**: Migrate one route file at a time, converting each
   Express Router into a Fastify plugin.
3. **Replace middleware with hooks**: Convert Express middleware to
   Fastify lifecycle hooks (`onRequest`, `preHandler`, etc.).
4. **Add schemas**: Introduce JSON Schema validation to your routes for
   automatic validation and serialization.
5. **Replace packages**: Swap Express community packages with their
   Fastify equivalents listed above.
6. **Remove compatibility layer**: Once all routes are migrated, remove
   `@fastify/express` or `@fastify/middie`.

## Further Reading

- [Getting Started](./Getting-Started.md)
- [Plugins Guide](./Plugins-Guide.md)
- [Hooks](../Reference/Hooks.md)
- [Validation and Serialization](../Reference/Validation-and-Serialization.md)
- [Lifecycle](../Reference/Lifecycle.md)
- [Ecosystem](./Ecosystem.md)
