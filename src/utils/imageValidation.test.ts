import { describe, expect, it } from 'vitest'
import { isValidImageFilename, isValidImageUrl } from './imageValidation'

describe('isValidImageUrl', () => {
  it.each([
    'http://example.com/a.jpg',
    'https://example.com/a.jpeg',
    'https://example.com/path/a.PNG?v=123',
    'https://example.com/a.gif',
    'https://example.com/a.webp',
  ])('accepts %s', (url) => {
    expect(isValidImageUrl(url)).toBe(true)
  })

  it.each([
    'ftp://example.com/a.jpg',
    'file:///path/to/a.jpg',
    'javascript:alert(1)//a.jpg',
    'https://example.com/document.pdf',
    'not-a-url',
    '',
  ])('refuses "%s"', (url) => {
    expect(isValidImageUrl(url)).toBe(false)
  })

  it('refuses HTTP where HTTPS is required', () => {
    expect(isValidImageUrl('http://example.com/a.jpg', true)).toBe(false)
    expect(isValidImageUrl('https://example.com/a.jpg', true)).toBe(true)
  })
})

it.each([
  { name: 'my-image_2.1.png', valid: true },
  { name: 'IMAGE.JPG', valid: true },
  { name: 'image.txt', valid: false },
  { name: 'image with spaces.jpg', valid: false },
  { name: '../image.jpg', valid: false },
])('answers $valid for the file name $name', ({ name, valid }) => {
  expect(isValidImageFilename(name)).toBe(valid)
})
