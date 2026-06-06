import { makeFetch } from 'supertest-fetch'
import { describe, expect, it } from 'vitest'
import { App, type Request, type Response } from '../../packages/app/src/index'
import { InitAppAndTest } from '../../test_helpers/initAppAndTest'

describe('Coverage gaps - App', () => {
  describe('use() with array of paths as base', () => {
    it('should mount middleware on multiple paths via array', async () => {
      const app = new App()

      app.use(['/foo', '/bar'], (_req: Request, res: Response) => {
        res.send('ok')
      })

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/foo').expect(200, 'ok')
      await fetch('/bar').expect(200, 'ok')
    })

    it('should not match paths outside the array', async () => {
      const app = new App()

      app.use(['/foo', '/bar'], (_req: Request, res: Response) => {
        res.send('ok')
      })

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/baz').expect(404)
    })
  })

  describe('route param parsing error handling', () => {
    it('should return 400 for URIError in URL params', async () => {
      const app = new App()

      app.get('/:param', (req: Request, res: Response) => {
        res.send(req.params.param)
      })

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/%E0%A4%A').expect(400)
    })
  })

  describe('req.stale property', () => {
    it('should return true when the response is not fresh', async () => {
      const { fetch } = InitAppAndTest((req: Request, res: Response) => {
        res.set('ETag', '"123"')
        res.json({ stale: req.stale })
      })

      await fetch('/').expect(200, { stale: true })
    })

    it('should return false when the response is fresh', async () => {
      const { fetch } = InitAppAndTest((_req: Request, res: Response) => {
        res.set('ETag', '"123"')
        res.send('hello')
      })

      await fetch('/', {
        headers: { 'If-None-Match': '"123"', 'Cache-Control': 'max-age=3600' }
      }).expectStatus(304)
    })
  })

  describe('error handling', () => {
    it('should handle errors thrown in async handlers', async () => {
      const app = new App({
        onError: (_err, _req, res) => res.status(500).end('caught')
      })

      app.use(async () => {
        throw new Error('async failure')
      })

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/').expect(500, 'caught')
    })

    it('should propagate errors to parent app onError when sub-app uses default handler', async () => {
      const app = new App({
        onError: (_err, _req, res) => res.status(503).end('parent caught')
      })
      const sub = new App()

      sub.use((_req, _res, next) => next('sub error'))

      app.use('/sub', sub)

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/sub').expect(503, 'parent caught')
    })

    it('should handle string errors in default onError handler', async () => {
      const app = new App()

      app.use((_req, _res, next) => next('string error'))

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/').expect(500, 'string error')
    })

    it('should handle errors with status code', async () => {
      const app = new App()

      app.use((_req, _res, next) => {
        const err = new Error('not found') as Error & { status: number }
        err.status = 404
        next(err)
      })

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/').expect(404)
    })
  })

  describe('middleware ordering', () => {
    it('should execute middleware in order', async () => {
      const app = new App()
      const order: number[] = []

      app.use((_req, _res, next) => {
        order.push(1)
        next()
      })
      app.use((_req, _res, next) => {
        order.push(2)
        next()
      })
      app.use((_req, res) => {
        order.push(3)
        res.json(order)
      })

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/').expect(200, [1, 2, 3])
    })

    it('should skip remaining middleware when response is sent', async () => {
      const app = new App()
      let reached = false

      app.use((_req, res) => {
        res.send('done')
      })
      app.use(() => {
        reached = true
      })

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/').expect(200, 'done')
      expect(reached).toBe(false)
    })
  })

  describe('HTTP methods', () => {
    it('should handle POST requests', async () => {
      const app = new App()

      app.post('/data', (_req: Request, res: Response) => {
        res.status(201).send('created')
      })

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/data', { method: 'POST' }).expect(201, 'created')
    })

    it('should handle PUT requests', async () => {
      const app = new App()

      app.put('/data/:id', (req: Request, res: Response) => {
        res.send(`updated ${req.params.id}`)
      })

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/data/42', { method: 'PUT' }).expect(200, 'updated 42')
    })

    it('should handle DELETE requests', async () => {
      const app = new App()

      app.delete('/data/:id', (req: Request, res: Response) => {
        res.send(`deleted ${req.params.id}`)
      })

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/data/7', { method: 'DELETE' }).expect(200, 'deleted 7')
    })

    it('should handle PATCH requests', async () => {
      const app = new App()

      app.patch('/data/:id', (req: Request, res: Response) => {
        res.send(`patched ${req.params.id}`)
      })

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/data/5', { method: 'PATCH' }).expect(200, 'patched 5')
    })
  })

  describe('wildcard routes', () => {
    it('should match wildcard routes', async () => {
      const app = new App()

      app.get('/files/*', (req: Request, res: Response) => {
        res.send(`file: ${req.params.wild}`)
      })

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/files/docs/readme.md').expect(200, 'file: docs/readme.md')
    })
  })

  describe('res.locals', () => {
    it('should initialize res.locals as empty object', async () => {
      const { fetch } = InitAppAndTest((_req: Request, res: Response) => {
        res.json({ hasLocals: typeof res.locals === 'object', empty: Object.keys(res.locals).length === 0 })
      })

      await fetch('/').expect(200, { hasLocals: true, empty: true })
    })

    it('should persist locals across middleware', async () => {
      const app = new App()

      app.use((_req, res, next) => {
        res.locals.user = 'alice'
        next()
      })
      app.get('/', (_req, res) => {
        res.send(res.locals.user)
      })

      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/').expect(200, 'alice')
    })
  })
})
