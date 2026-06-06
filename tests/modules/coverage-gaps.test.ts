import type { IncomingMessage } from 'node:http'
import { describe, expect, it } from 'vitest'
import { Negotiator } from '../../packages/accepts/src/negotiator'
import { contentDisposition, parse } from '../../packages/content-disposition/src'

describe('content-disposition coverage gaps', () => {
  describe('parse() with extended field values', () => {
    it('should handle a utf-8 encoded extended field', () => {
      const result = parse("attachment; filename*=UTF-8''hello.txt")
      expect(result).toEqual({
        type: 'attachment',
        parameters: { filename: 'hello.txt' }
      })
    })

    it('should parse iso-8859-1 encoded extended field', () => {
      const result = parse("attachment; filename*=ISO-8859-1''hello.txt")
      expect(result).toEqual({
        type: 'attachment',
        parameters: { filename: 'hello.txt' }
      })
    })

    it('should throw on unsupported charset in extended field', () => {
      expect(() => parse("attachment; filename*=KOI8-R''hello.txt")).toThrow('unsupported charset in extended field')
    })

    it('should throw on invalid encoded utf-8', () => {
      expect(() => parse("attachment; filename*=UTF-8''%C0%AF")).toThrow('invalid encoded utf-8')
    })
  })

  describe('createParams - filename not suitable for quoted string, no usable fallback', () => {
    it('should set both filename and filename* when latin1 fallback differs from name', () => {
      const result = contentDisposition('file\x01name.txt')
      expect(result).toContain('filename*=')
      expect(result).toContain('filename="file?name.txt"')
    })

    it('should set filename* for hex-escaped name with matching latin1 fallback', () => {
      // A filename with %20 passes TEXT_REGEXP but matches HEX_ESCAPE_REGEXP
      // fallback defaults to true, getlatin1 returns same string, so hasFallback=false
      const result = contentDisposition('file%20name.txt')
      expect(result).toContain('filename*=')
      expect(result).toContain('filename="file%20name.txt"')
    })
  })

  describe('format() parameters branch', () => {
    it('should return type only when no filename is provided (empty parameters)', () => {
      const result = contentDisposition()
      expect(result).toBe('attachment')
    })
  })

  describe('createParams - isQuotedString true with hasFallback false', () => {
    it('should set filename when isQuotedString is true and fallback equals name', () => {
      const result = contentDisposition('report.pdf', { fallback: 'report.pdf' })
      expect(result).toContain('filename="report.pdf"')
    })

    it('should set filename directly when isQuotedString is true and fallback is true with ASCII name', () => {
      const result = contentDisposition('simple.txt')
      expect(result).toContain('filename="simple.txt"')
      expect(result).not.toContain('filename*=')
    })
  })

  describe('parse() - extended field with already decoded param takes precedence', () => {
    it('should skip filename if filename* was already parsed', () => {
      const result = parse('attachment; filename*=UTF-8\'\'encoded.txt; filename="fallback.txt"')
      expect(result.parameters.filename).toBe('encoded.txt')
    })
  })
})

describe('negotiator coverage gaps', () => {
  function createRequest(headers: Record<string, string>): IncomingMessage {
    return { headers } as unknown as IncomingMessage
  }

  describe('preferredMediaTypes ordering', () => {
    it('should prefer earlier item when quality is the same', () => {
      const req = createRequest({ accept: 'text/plain, text/html' })
      const negotiator = new Negotiator(req)

      const result = negotiator.mediaTypes()
      expect(result[0]).toBe('text/plain')
      expect(result[1]).toBe('text/html')
    })

    it('should sort by quality first, then by specificity', () => {
      const req = createRequest({ accept: 'text/*;q=0.8, text/html' })
      const negotiator = new Negotiator(req)

      const result = negotiator.mediaTypes(['text/html', 'text/plain'])
      expect(result[0]).toBe('text/html')
      expect(result[1]).toBe('text/plain')
    })
  })

  describe('media type params matching', () => {
    it('should match when accept has wildcard param value', () => {
      const req = createRequest({ accept: 'text/html;level=*' })
      const negotiator = new Negotiator(req)

      const result = negotiator.mediaTypes(['text/html;level=1'])
      expect(result).toContain('text/html;level=1')
    })

    it('should match when accept and provided have the same params', () => {
      const req = createRequest({ accept: 'text/html;level=1' })
      const negotiator = new Negotiator(req)

      const result = negotiator.mediaTypes(['text/html;level=1'])
      expect(result).toContain('text/html;level=1')
    })

    it('should not match when accept has params but provided does not have matching params', () => {
      const req = createRequest({ accept: 'text/html;level=1' })
      const negotiator = new Negotiator(req)

      const result = negotiator.mediaTypes(['text/html;level=2'])
      expect(result).toEqual([])
    })
  })

  describe('charset negotiation', () => {
    it('should return all charsets when no preference is given', () => {
      const req = createRequest({ 'accept-charset': 'utf-8, iso-8859-1;q=0.5' })
      const negotiator = new Negotiator(req)

      const result = negotiator.charsets()
      expect(result[0]).toBe('utf-8')
      expect(result[1]).toBe('iso-8859-1')
    })

    it('should return preferred charset from available list', () => {
      const req = createRequest({ 'accept-charset': 'utf-8, iso-8859-1;q=0.5' })
      const negotiator = new Negotiator(req)

      const result = negotiator.charsets(['iso-8859-1', 'utf-8'])
      expect(result[0]).toBe('utf-8')
    })
  })

  describe('encoding negotiation', () => {
    it('should return preferred encodings', () => {
      const req = createRequest({ 'accept-encoding': 'gzip, deflate;q=0.5' })
      const negotiator = new Negotiator(req)

      const result = negotiator.encodings()
      expect(result[0]).toBe('gzip')
    })

    it('should handle identity encoding', () => {
      const req = createRequest({ 'accept-encoding': 'identity' })
      const negotiator = new Negotiator(req)

      const result = negotiator.encodings(['gzip', 'identity'])
      expect(result).toContain('identity')
    })
  })

  describe('language negotiation', () => {
    it('should return preferred languages', () => {
      const req = createRequest({ 'accept-language': 'en;q=0.8, fr' })
      const negotiator = new Negotiator(req)

      const result = negotiator.languages()
      expect(result[0]).toBe('fr')
      expect(result[1]).toBe('en')
    })

    it('should match language prefix', () => {
      const req = createRequest({ 'accept-language': 'en' })
      const negotiator = new Negotiator(req)

      const result = negotiator.languages(['en-US', 'fr'])
      expect(result[0]).toBe('en-US')
    })
  })
})
