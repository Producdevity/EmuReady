import { fireEvent, render, screen } from '@testing-library/react'
import { type ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { OptimizedImage } from './OptimizedImage'

vi.mock('next/image', () => ({
  default: (props: ComponentProps<'img'>) => (
    <img
      src={props.src}
      alt={props.alt}
      className={props.className}
      onLoad={props.onLoad}
      onError={props.onError}
    />
  ),
}))

describe('OptimizedImage', () => {
  const cover = () => screen.getByAltText('Cover')

  it('shows the spinner until the image has loaded', () => {
    const view = render(<OptimizedImage src="https://example.com/first.png" alt="Cover" />)
    expect(cover()).toHaveClass('opacity-0')
    fireEvent.load(cover())
    expect(cover()).toHaveClass('opacity-100')

    view.rerender(<OptimizedImage src="https://example.com/second.png" alt="Cover" />)
    expect(cover()).toHaveAttribute('src', 'https://example.com/second.png')
    expect(cover()).toHaveClass('opacity-0')
  })

  it.each([
    ['loads', fireEvent.load],
    ['fails too', fireEvent.error],
  ])('keeps the spinner after a failed image until the placeholder %s', (_result, finish) => {
    render(<OptimizedImage src="https://example.com/first.png" alt="Cover" />)

    fireEvent.error(cover())
    expect(cover()).toHaveAttribute('src', '/placeholder/game.svg')
    expect(cover()).toHaveClass('opacity-0')

    finish(cover())
    expect(cover()).toHaveClass('opacity-100')
  })

  it('keeps the placeholder when the same address is entered again with a space', () => {
    const view = render(<OptimizedImage src="https://example.com/first.png" alt="Cover" />)
    fireEvent.error(cover())
    fireEvent.load(cover())

    view.rerender(<OptimizedImage src="https://example.com/first.png " alt="Cover" />)
    expect(cover()).toHaveAttribute('src', '/placeholder/game.svg')
    expect(cover()).toHaveClass('opacity-100')
  })
})
