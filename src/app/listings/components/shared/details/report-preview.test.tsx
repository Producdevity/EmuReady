import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { getReportPreview } from './report-preview'
import { ReportDetailSkeleton } from './ReportDetailSkeleton'

vi.mock('@clerk/nextjs', () => ({ useUser: () => ({ isLoaded: false, user: null }) }))

function publicReport(isErotic: boolean): Parameters<typeof getReportPreview>[1] {
  return {
    id: 'report-1',
    gameId: 'game-1',
    emulatorId: 'emulator-1',
    notes: null,
    createdAt: new Date('2026-12-01T10:00:00Z'),
    game: { title: 'Test Game', imageUrl: null, boxartUrl: null, bannerUrl: null, isErotic },
    emulator: { name: 'Eden' },
    performance: { label: 'Great', rank: 2, description: null },
    author: { name: 'Report Author' },
    hardware: {
      name: 'Ryzen 7 / RTX 4070',
      description: 'Ryzen 7 with RTX 4070',
      ratedPart: 'NVIDIA RTX 4070',
      cacheTags: [],
    },
  }
}

it('shows the game, the rated hardware and the rating while the report loads', () => {
  render(<ReportDetailSkeleton preview={getReportPreview('pc', publicReport(false))} />)

  expect(screen.getByRole('heading', { name: 'Test Game' })).toBeInTheDocument()
  expect(screen.getByText('NVIDIA RTX 4070')).toBeInTheDocument()
  expect(screen.getByText('Great')).toBeInTheDocument()
  expect(screen.queryByText('Report Author')).not.toBeInTheDocument()
})

it('has no preview for an adult game', () => {
  expect(getReportPreview('pc', publicReport(true))).toBeUndefined()
})
