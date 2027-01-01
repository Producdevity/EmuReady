/**
 * @vitest-environment node
 */
import { expect, it } from 'vitest'
import { parseMarkdown } from './markdown'

it('renders and sanitizes Markdown on the server, where there is no DOM', () => {
  const result = parseMarkdown('**safe** <script>alert("xss")</script>')

  expect(result).toContain('<strong>safe</strong>')
  expect(result).not.toContain('<script')
})
