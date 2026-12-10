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
  it('stays hidden until the image or its placeholder has loaded', () => {
    const view = render(<OptimizedImage src="https://example.com/first.png" alt="Cover" />)
    const cover = () => screen.getByAltText('Cover')
    expect(cover()).toHaveClass('opacity-0')

    fireEvent.error(cover())
    expect(cover()).toHaveAttribute('src', '/placeholder/game.svg')
    expect(cover()).toHaveClass('opacity-0')
    fireEvent.load(cover())
    expect(cover()).toHaveClass('opacity-100')

    view.rerender(<OptimizedImage src="https://example.com/second.png" alt="Cover" />)
    expect(cover()).toHaveAttribute('src', 'https://example.com/second.png')
    expect(cover()).toHaveClass('opacity-0')
  })
})
