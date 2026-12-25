import { describe, expect, it } from 'vitest'
import { hasMarkdownSyntax } from './markdown-syntax'

describe('hasMarkdownSyntax', () => {
  it('should detect bold syntax', () => {
    expect(hasMarkdownSyntax('This is **bold** text')).toBe(true)
  })

  it('should detect italic syntax', () => {
    expect(hasMarkdownSyntax('This is *italic* text')).toBe(true)
  })

  it('should detect numbered lists', () => {
    const text = `Some text before
1. First item
2. Second item
3. Third item`
    expect(hasMarkdownSyntax(text)).toBe(true)
  })

  it('should detect numbered lists with the bug report example', () => {
    const text = `Portal is in Xbox input mode. Requires adjustments:
1. From GameNative settings, go to **Emulation > Box64 Preset**
1. Under Preset name, select the **Performance** preset
1. Change **BOX64_AVX** to **1**`
    expect(hasMarkdownSyntax(text)).toBe(true)
  })

  it('should detect unordered lists', () => {
    const text = `Some text
- Item one
- Item two
* Item three`
    expect(hasMarkdownSyntax(text)).toBe(true)
  })

  it('should detect headers', () => {
    const text = `Some text
# Header 1
## Header 2`
    expect(hasMarkdownSyntax(text)).toBe(true)
  })

  it('should detect inline code', () => {
    expect(hasMarkdownSyntax('Use `code` here')).toBe(true)
  })

  it('should detect code blocks', () => {
    const text = '```\ncode block\n```'
    expect(hasMarkdownSyntax(text)).toBe(true)
  })

  it('should detect blockquotes', () => {
    const text = `Normal text
> This is a quote`
    expect(hasMarkdownSyntax(text)).toBe(true)
  })

  it('should detect links', () => {
    expect(hasMarkdownSyntax('Check [this link](https://example.com)')).toBe(true)
  })

  it('should return false for plain text', () => {
    expect(hasMarkdownSyntax('This is just plain text without any markdown')).toBe(false)
  })

  it('should return false for empty text', () => {
    expect(hasMarkdownSyntax('')).toBe(false)
  })
})
