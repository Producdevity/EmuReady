import { describe, it, expect } from 'vitest'
import { sanitizeString } from './validation'

describe('sanitizeString', () => {
  it('should trim whitespace', () => {
    expect(sanitizeString('  test  ')).toBe('test')
  })

  it('should remove dangerous characters', () => {
    expect(sanitizeString('<script>alert("xss")</script>')).toBe('scriptalert"xss"script')
    expect(sanitizeString('function() { return null; }')).toBe('function  return null; ')
    expect(sanitizeString('user[0]')).toBe('user0')
  })

  it('should handle non-string inputs', () => {
    expect(sanitizeString(null as unknown as string)).toBe('')
    expect(sanitizeString(undefined as unknown as string)).toBe('')
  })
})
