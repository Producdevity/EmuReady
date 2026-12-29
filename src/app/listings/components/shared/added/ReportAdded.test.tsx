import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { ApprovalStatus } from '@orm'
import { ReportAdded } from './ReportAdded'

const part = { id: 'part-1', modelName: 'Model', brand: { id: 'brand-1', name: 'Brand' } }

function open(reportType: 'handheld' | 'pc', status: ApprovalStatus) {
  const report = {
    id: 'report-1',
    status,
    createdAt: new Date(),
    game: { id: 'game-1', title: 'Test game', imageUrl: null },
    emulator: { id: 'emulator-1', name: 'Test emulator' },
    performance: { id: 1, label: 'Perfect', rank: 1, description: null },
  }
  return render(<ReportAdded reportType={reportType} reportId={report.id} />, {
    wrapper: createApiWrapper({
      'listings.byId': () => ({ ...report, device: part }),
      'pcListings.byId': () => ({ ...report, cpu: part, gpu: null }),
    }),
  })
}

it.each([
  ['handheld', '/listings', 'Brand Model, Test emulator'],
  ['pc', '/pc-listings', 'Integrated Graphics, Test emulator'],
] as const)('says what happens next with a %s report', async (reportType, path, setup) => {
  open(reportType, ApprovalStatus.PENDING)
  expect(await screen.findByText(setup)).toBeInTheDocument()
  expect(screen.getByText('A moderator checks the report').closest('li')).toHaveAttribute(
    'aria-current',
    'step',
  )
  expect(screen.getByRole('link', { name: 'Add another report' })).toHaveAttribute(
    'href',
    `${path}/new`,
  )
  expect(screen.getByRole('link', { name: 'View report' })).toHaveAttribute(
    'href',
    `${path}/report-1`,
  )
})

it('does not announce a review for a report that is public already', async () => {
  open('handheld', ApprovalStatus.APPROVED)
  expect(await screen.findByText('Everyone can see it')).toBeInTheDocument()
  expect(screen.queryByText('A moderator checks the report')).toBeNull()
})
