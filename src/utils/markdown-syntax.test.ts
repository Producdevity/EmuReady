import { expect, it } from 'vitest'
import { hasMarkdownSyntax } from './markdown-syntax'

it.each([
  'This is **bold** text',
  'This is *italic* text',
  'Requires adjustments:\n1. Go to the settings\n1. Select a preset',
  'Some text\n- Item one\n- Item two',
  'Some text\n# Header',
  'Use `code` here',
  '```\ncode block\n```',
  'Normal text\n> This is a quote',
  'Check [this link](https://example.com)',
])('recognizes Markdown in %j', (text) => {
  expect(hasMarkdownSyntax(text)).toBe(true)
})

it.each(['This is just plain text', ''])('takes %j as plain text', (text) => {
  expect(hasMarkdownSyntax(text)).toBe(false)
})
