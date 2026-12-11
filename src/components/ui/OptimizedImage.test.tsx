import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OptimizedImage } from './OptimizedImage'

const RAWG = 'https://media.rawg.io/media'
const PLACEHOLDER = new URL('/placeholder/game.svg', window.location.origin).href

describe('OptimizedImage', () => {
  const cover = () => screen.getByAltText<HTMLImageElement>('Cover')
  const placeholderShown = () =>
    waitFor(() => {
      expect(cover().src).toBe(PLACEHOLDER)
      expect(cover()).toHaveClass('opacity-100')
    })

  function failUntilPlaceholder() {
    while (cover().src !== PLACEHOLDER) fireEvent.error(cover())
  }

  it('shows the spinner until the image has loaded', async () => {
    const view = render(<OptimizedImage src="https://example.com/first.png" alt="Cover" />)
    expect(cover()).toHaveClass('opacity-0')
    fireEvent.load(cover())
    await waitFor(() => expect(cover()).toHaveClass('opacity-100'))

    view.rerender(<OptimizedImage src="https://example.com/second.png" alt="Cover" />)
    expect(cover()).toHaveAttribute('src', 'https://example.com/second.png')
    expect(cover()).toHaveClass('opacity-0')
  })

  it.each([
    ['loads', fireEvent.load],
    ['fails too', fireEvent.error],
  ])('keeps the spinner after a failed image until the placeholder %s', async (_result, finish) => {
    render(<OptimizedImage src="https://example.com/first.png" alt="Cover" />)

    fireEvent.error(cover())
    expect(cover().src).toBe(PLACEHOLDER)
    expect(cover()).toHaveClass('opacity-0')

    finish(cover())
    await waitFor(() => expect(cover()).toHaveClass('opacity-100'))
  })

  it('keeps the placeholder when the same address is entered again with a space', async () => {
    const view = render(<OptimizedImage src="https://example.com/first.png" alt="Cover" />)
    fireEvent.error(cover())
    fireEvent.load(cover())
    await placeholderShown()

    view.rerender(<OptimizedImage src="https://example.com/first.png " alt="Cover" />)
    await placeholderShown()
  })

  it('shows the placeholder again when the next address fails too', async () => {
    const view = render(<OptimizedImage src={`${RAWG}/games/a.jpg`} alt="Cover" />)
    failUntilPlaceholder()
    fireEvent.load(cover())
    await placeholderShown()

    view.rerender(<OptimizedImage src={`${RAWG}/games/b.jpg`} alt="Cover" />)
    expect(cover()).toHaveClass('opacity-0')
    failUntilPlaceholder()
    fireEvent.load(cover())
    await placeholderShown()
  })

  it('loads a new image when the next address has the same smaller version', async () => {
    const view = render(<OptimizedImage src={`${RAWG}/games/a.jpg`} alt="Cover" />)
    const first = cover()
    fireEvent.load(first)
    await waitFor(() => expect(cover()).toHaveClass('opacity-100'))

    view.rerender(<OptimizedImage src={`${RAWG}/resize/1280/-/games/a.jpg`} alt="Cover" />)
    expect(cover()).not.toBe(first)
    fireEvent.load(cover())
    await waitFor(() => expect(cover()).toHaveClass('opacity-100'))
  })
})
