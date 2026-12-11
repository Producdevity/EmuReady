import { describe, it, expect } from 'vitest'
import { isValidImageUrl, isValidImageFilename } from './imageValidation'

describe('imageValidation', () => {
  describe('isValidImageUrl', () => {
    describe('valid URLs', () => {
      it('should accept HTTP URLs with valid extensions', () => {
        expect(isValidImageUrl('http://example.com/image.jpg')).toBe(true)
        expect(isValidImageUrl('http://example.com/image.jpeg')).toBe(true)
        expect(isValidImageUrl('http://example.com/image.png')).toBe(true)
        expect(isValidImageUrl('http://example.com/image.gif')).toBe(true)
        expect(isValidImageUrl('http://example.com/image.webp')).toBe(true)
      })

      it('should accept HTTPS URLs with valid extensions', () => {
        expect(isValidImageUrl('https://example.com/image.jpg')).toBe(true)
        expect(isValidImageUrl('https://example.com/image.png')).toBe(true)
      })

      it('should be case insensitive for extensions', () => {
        expect(isValidImageUrl('https://example.com/image.JPG')).toBe(true)
        expect(isValidImageUrl('https://example.com/image.PNG')).toBe(true)
        expect(isValidImageUrl('https://example.com/image.GIF')).toBe(true)
      })

      it('should handle complex paths', () => {
        expect(isValidImageUrl('https://cdn.example.com/users/123/images/profile.jpg')).toBe(true)
        expect(isValidImageUrl('https://example.com/path/to/image.png?v=123')).toBe(true)
      })
    })

    describe('invalid URLs', () => {
      it('should reject non-HTTP(S) protocols', () => {
        expect(isValidImageUrl('ftp://example.com/image.jpg')).toBe(false)
        expect(isValidImageUrl('file:///path/to/image.jpg')).toBe(false)
      })

      it('should reject URLs without valid image extensions', () => {
        expect(isValidImageUrl('https://example.com/document.pdf')).toBe(false)
        expect(isValidImageUrl('https://example.com/video.mp4')).toBe(false)
        expect(isValidImageUrl('https://example.com/page.html')).toBe(false)
      })

      it('should reject malformed URLs', () => {
        expect(isValidImageUrl('not-a-url')).toBe(false)
        expect(isValidImageUrl('://missing-protocol.com/image.jpg')).toBe(false)
        expect(isValidImageUrl('')).toBe(false)
      })
    })

    describe('HTTPS requirement', () => {
      it('should reject HTTP when HTTPS is required', () => {
        expect(isValidImageUrl('http://example.com/image.jpg', true)).toBe(false)
      })

      it('should accept HTTPS when HTTPS is required', () => {
        expect(isValidImageUrl('https://example.com/image.jpg', true)).toBe(true)
      })
    })
  })

  describe('isValidImageFilename', () => {
    it('should accept valid filenames', () => {
      expect(isValidImageFilename('image.jpg')).toBe(true)
      expect(isValidImageFilename('my-image_2.png')).toBe(true)
      expect(isValidImageFilename('profile.123.gif')).toBe(true)
      expect(isValidImageFilename('logo.webp')).toBe(true)
    })

    it('should reject invalid filenames', () => {
      expect(isValidImageFilename('image without extension')).toBe(false)
      expect(isValidImageFilename('image.txt')).toBe(false)
      expect(isValidImageFilename('image with spaces.jpg')).toBe(false)
      expect(isValidImageFilename('image@symbol.png')).toBe(false)
    })

    it('should be case insensitive', () => {
      expect(isValidImageFilename('IMAGE.JPG')).toBe(true)
      expect(isValidImageFilename('Image.PNG')).toBe(true)
    })
  })
})
