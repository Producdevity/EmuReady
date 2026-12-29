import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MarkdownRenderer } from './MarkdownRenderer'

function getRenderedElement(element: Element | null): HTMLElement {
  if (element instanceof HTMLElement) return element

  throw new Error('Expected MarkdownRenderer to render an element')
}

describe('MarkdownRenderer', () => {
  it('renders plain text without markdown wrapping when fallback is enabled', () => {
    const content = 'First line\nSecond line'
    const { container } = render(<MarkdownRenderer content={content} fallbackToPlainText />)

    const wrapper = getRenderedElement(container.firstElementChild)

    expect(wrapper.textContent).toBe(content)
    expect(wrapper).toHaveClass('whitespace-pre-wrap')
    expect(container.querySelector('p')).not.toBeInTheDocument()
  })

  it('parses content when markdown syntax is present', async () => {
    render(<MarkdownRenderer content="Use **bold** and `code`" fallbackToPlainText />)

    expect(await screen.findByText('bold')).toHaveProperty('tagName', 'STRONG')
    expect(screen.getByText('code').tagName).toBe('CODE')
  })

  it('strikes text through, also when that is its only formatting', async () => {
    render(<MarkdownRenderer content="~~outdated~~" fallbackToPlainText />)

    expect(await screen.findByText('outdated')).toHaveProperty('tagName', 'S')
  })

  it('shows the text as it was written until the parser has loaded', async () => {
    const parser = Promise.withResolvers<void>()
    vi.resetModules()
    vi.doMock('./ParsedMarkdown', async (importOriginal) => {
      await parser.promise
      return importOriginal()
    })
    const { MarkdownRenderer: FreshRenderer } = await import('./MarkdownRenderer')
    const { container } = render(<FreshRenderer content={'**One**\nTwo'} />)
    expect(container.textContent).toBe('**One**\nTwo')

    parser.resolve()
    expect(await screen.findByText('One')).toHaveProperty('tagName', 'STRONG')
    vi.doUnmock('./ParsedMarkdown')
  })

  it('escapes literal HTML in plain-text notes without changing their content', () => {
    const content = 'resolution=1080 <3 <img src=x onerror=alert(1)>'
    const { container } = render(<MarkdownRenderer content={content} fallbackToPlainText />)
    expect(container.textContent).toBe(content)
    expect(container.querySelector('img')).not.toBeInTheDocument()
  })

  it('sanitizes raw HTML and unsafe links at the Markdown rendering boundary', async () => {
    const content =
      '**safe** <script>alert(1)</script> <img src=x onerror=alert(1)> [bad](javascript:alert(1))'
    const { container } = render(<MarkdownRenderer content={content} fallbackToPlainText />)
    expect(await screen.findByText('safe')).toHaveProperty('tagName', 'STRONG')
    expect(container.querySelector('script, [onerror], a[href^="javascript:"]')).toBeNull()
  })
})
