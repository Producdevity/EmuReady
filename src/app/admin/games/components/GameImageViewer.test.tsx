import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { type GameWithImages } from './game-images'
import { GameImageViewer } from './GameImageViewer'

const game: GameWithImages = {
  title: 'Okami',
  boxartUrl: 'https://images.example.com/boxart.png',
  bannerUrl: 'https://images.example.com/banner.png',
  imageUrl: 'https://images.example.com/main.png',
}

function renderViewer(props: Partial<Parameters<typeof GameImageViewer>[0]> = {}) {
  return render(<GameImageViewer game={game} layoutId="test" heightClassName="h-64" {...props} />)
}

describe('GameImageViewer', () => {
  it('switches between the images a game has', () => {
    renderViewer()

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Box Art',
      'Banner',
      'Main Image',
    ])
    expect(screen.getByRole('img', { name: 'Okami - Box Art' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Banner' }))

    expect(screen.getByRole('img', { name: 'Okami - Banner' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open full size in a new tab' })).toHaveAttribute(
      'href',
      game.bannerUrl,
    )
  })

  it('shows the only image without tabs, whichever one it is', () => {
    renderViewer({ game: { title: 'Okami', bannerUrl: game.bannerUrl } })

    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Okami - Banner' })).toBeInTheDocument()
  })

  it('opens on the requested image and reports which one was clicked', () => {
    const onImageClick = vi.fn()
    renderViewer({ initialImageType: 'main', onImageClick })

    fireEvent.click(screen.getByRole('button', { name: 'Enlarge Main Image' }))

    expect(onImageClick).toHaveBeenCalledWith('main')
  })

  it('moves on to the next image when one cannot be loaded', () => {
    renderViewer({ game: { title: 'Okami', boxartUrl: game.boxartUrl, imageUrl: game.imageUrl } })

    fireEvent.error(screen.getByRole('img', { name: 'Okami - Box Art' }))

    expect(screen.getByRole('img', { name: 'Okami - Main Image' })).toBeInTheDocument()
  })

  it('says so when a game has no images', () => {
    renderViewer({ game: { title: 'Okami' } })

    expect(screen.getByText('No images available')).toBeInTheDocument()
  })
})
