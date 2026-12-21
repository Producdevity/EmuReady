import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { GameImage } from './GameImage'
import type { ImgHTMLAttributes } from 'react'

vi.mock('next/image', () => ({
  default: (
    props: ImgHTMLAttributes<HTMLImageElement> & {
      fill?: boolean
      preload?: boolean
      unoptimized?: boolean
    },
  ) => {
    const { fill: _fill, preload: _preload, unoptimized: _unoptimized, ...imgProps } = props
    return <img alt={String(imgProps.alt ?? '')} {...imgProps} />
  },
}))

const game = {
  id: 'game-1',
  title: 'Wide Cover Game',
  boxartUrl: 'https://example.com/boxart.jpg',
  bannerUrl: 'https://example.com/banner.jpg',
}

describe('GameImage', () => {
  it('shows the box art, or the banner when that is preferred', () => {
    const { rerender } = render(<GameImage game={game} />)
    expect(screen.getByAltText(game.title)).toHaveAttribute('src', game.boxartUrl)

    rerender(<GameImage game={game} prioritizeBanner />)
    expect(screen.getByAltText(game.title)).toHaveAttribute('src', game.bannerUrl)
  })

  it('shows the title when the image cannot be loaded', () => {
    render(<GameImage game={game} />)
    fireEvent.error(screen.getByAltText(game.title))

    expect(screen.queryByRole('img', { name: game.title })).not.toBeInTheDocument()
    expect(screen.getByText(game.title)).toBeInTheDocument()
  })

  it('shows the title of a game without art only when a fallback is wanted', () => {
    const { container, rerender } = render(<GameImage game={{ id: 'game-2', title: 'No Art' }} />)
    expect(container).toBeEmptyDOMElement()

    rerender(<GameImage game={{ id: 'game-2', title: 'No Art' }} showFallback />)
    expect(screen.getByText('No Art')).toBeInTheDocument()
  })
})
