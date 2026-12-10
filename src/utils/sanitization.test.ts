import { describe, it, expect } from 'vitest'
import { sanitizeBio } from './sanitization'

describe('sanitizeBio', () => {
  it('should return empty string for empty input', () => {
    expect(sanitizeBio('')).toBe('')
  })

  it('should return plain text unchanged', () => {
    const plainText = 'I am a software developer who loves coding.'
    expect(sanitizeBio(plainText)).toBe(plainText)
  })

  it('should remove all HTML tags', () => {
    const htmlBio = 'I am a <b>software developer</b> who <em>loves</em> <p>coding</p>.'
    expect(sanitizeBio(htmlBio)).toBe('I am a software developer who loves coding.')
  })

  it('should remove script tags and content', () => {
    const maliciousBio = 'Normal bio <script>alert("XSS")</script> continues here'
    expect(sanitizeBio(maliciousBio)).toBe('Normal bio alert("XSS") continues here')
  })

  it('should remove javascript: URLs', () => {
    const jsBio = 'Visit my site javascript:alert(1) for more info'
    expect(sanitizeBio(jsBio)).toBe('Visit my site alert(1) for more info')
  })

  it('should remove data: URLs', () => {
    const dataBio = 'Check out data:text/html,<script>alert(1)</script> my portfolio'
    expect(sanitizeBio(dataBio)).toBe('Check out text/html,alert(1) my portfolio')
  })

  it('should handle complex HTML structures', () => {
    const complexBio =
      '<div class="profile"><h1>John Doe</h1><p>Software Engineer at <a href="javascript:alert(1)">Company</a></p></div>'
    expect(sanitizeBio(complexBio)).toBe('John DoeSoftware Engineer at Company')
  })

  it('should preserve spaces between removed tags', () => {
    const spacedBio = 'I work with <span>React</span> and <span>Node.js</span> daily.'
    expect(sanitizeBio(spacedBio)).toBe('I work with React and Node.js daily.')
  })

  it('should trim whitespace', () => {
    const spacedBio = '   <p>Spaced bio</p>   '
    expect(sanitizeBio(spacedBio)).toBe('Spaced bio')
  })

  it('should handle nested HTML tags', () => {
    const nestedBio = '<div><p>I love <strong><em>web development</em></strong> very much</p></div>'
    expect(sanitizeBio(nestedBio)).toBe('I love web development very much')
  })

  it('should handle mixed case in URLs', () => {
    const mixedCase = 'JAVASCRIPT:alert(1) and DATA:image/png,test'
    expect(sanitizeBio(mixedCase)).toBe('alert(1) and image/png,test')
  })

  it('should handle malformed HTML', () => {
    const malformed = 'Bio with <div unclosed tag and <script>alert(1) incomplete'
    expect(sanitizeBio(malformed)).toBe('Bio with alert(1) incomplete')
  })

  it('should handle multiple consecutive tags', () => {
    const multipleTags = 'Text<b></b><i></i><em></em>More text'
    expect(sanitizeBio(multipleTags)).toBe('TextMore text')
  })
})
