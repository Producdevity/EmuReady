import { fireEvent, render, screen } from '@testing-library/react'
import { type ImageProps } from 'next/image'
import { describe, expect, it, vi } from 'vitest'
import { ImageRenderer } from './ImageRenderer'

vi.mock('next/image', () => ({
  default: (props: ImageProps) => (
    <img
      src={typeof props.src === 'string' ? props.src : ''}
      alt={props.alt}
      referrerPolicy={props.referrerPolicy}
      data-unoptimized={props.unoptimized}
      onLoad={props.onLoad}
      onError={props.onError}
    />
  ),
}))

const RAWG_COVER = 'https://media.rawg.io/media/games/cc1/cover.jpg'
const PLACEHOLDER = '/placeholder/game.svg'

function cover() {
  return screen.getByRole('img', { name: 'Mario' })
}

describe('ImageRenderer', () => {
  it('shows a smaller version of a large cover, then the original, then the placeholder', () => {
    const onError = vi.fn()
    render(<ImageRenderer src={RAWG_COVER} alt="Mario" width={10} height={10} onError={onError} />)
    expect(cover()).toHaveAttribute(
      'src',
      'https://media.rawg.io/media/resize/1280/-/games/cc1/cover.jpg',
    )

    fireEvent.error(cover())
    expect(cover()).toHaveAttribute('src', RAWG_COVER)
    expect(onError).not.toHaveBeenCalled()

    fireEvent.error(cover())
    expect(cover()).toHaveAttribute('src', PLACEHOLDER)
    expect(onError).toHaveBeenCalledOnce()
  })

  it('shows the placeholder for a broken image from any other site', () => {
    render(<ImageRenderer src="https://example.com/cover.jpg" alt="Mario" width={10} height={10} />)
    expect(cover()).toHaveAttribute('src', 'https://example.com/cover.jpg')

    fireEvent.error(cover())
    expect(cover()).toHaveAttribute('src', PLACEHOLDER)
  })

  it('loads images from other sites directly and without a referrer', () => {
    const view = render(
      <ImageRenderer src="https://example.com/cover.jpg" alt="Mario" width={10} height={10} />,
    )
    expect(cover()).toHaveAttribute('data-unoptimized', 'true')
    expect(cover()).toHaveAttribute('referrerpolicy', 'no-referrer')

    view.rerender(<ImageRenderer src={RAWG_COVER} alt="Mario" width={10} height={10} />)
    expect(cover()).not.toHaveAttribute('data-unoptimized', 'true')
    expect(cover()).not.toHaveAttribute('referrerpolicy')
  })

  it('starts again when another image is chosen', () => {
    const view = render(<ImageRenderer src="/uploads/a.jpg" alt="Mario" width={10} height={10} />)
    fireEvent.error(cover())
    view.rerender(<ImageRenderer src="/uploads/b.jpg" alt="Mario" width={10} height={10} />)

    expect(cover()).toHaveAttribute('src', '/uploads/b.jpg')
  })
})
