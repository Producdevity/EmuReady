import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { type GameReportRow } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { GameReportListRow } from './GameReportListRow'

vi.mock('@clerk/nextjs', () => ({ useUser: () => ({ isLoaded: true, user: null }) }))
vi.mock('@/hooks', () => ({
  useEmulatorLogos: () => ({ isHydrated: false, showEmulatorLogos: false }),
}))

const report: GameReportRow = {
  id: '00000000-0000-4000-a000-000000000001',
  createdAt: new Date('2026-01-01'),
  emulator: { id: '00000000-0000-4000-a000-000000000002', name: 'Eden', logo: null },
  performance: { id: 1, label: 'Perfect', rank: 1, description: null },
  author: null,
  isVerifiedDeveloper: false,
  successRate: 0.38,
  voteCount: 5,
  upVotes: 4,
  commentCount: 0,
}

it.each([
  [{ upVotes: 4, voteCount: 5 }, '4 of 5 found this helpful'],
  [{ upVotes: 0, voteCount: 1 }, '0 of 1 found this helpful'],
  [{ upVotes: 0, voteCount: 0 }, 'No votes'],
])('counts the helpful votes of a report with %o', (votes, text) => {
  render(
    <GameReportListRow
      type="handheld"
      report={{ ...report, ...votes }}
      hardware={{ name: 'Odin 2', details: null }}
      canEdit={false}
    />,
  )
  expect(screen.getByRole('listitem')).toHaveTextContent(text)
})
