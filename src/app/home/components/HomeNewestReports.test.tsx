import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { HomeNewestReports } from './HomeNewestReports'

vi.mock('next/navigation', async () => import('@/test/navigation'))

vi.mock('@/app/home/useHomeDevice', () => ({
  useHomeDevice: () => ({ device: null, isPending: false }),
}))
const shared = {
  createdAt: new Date(),
  id: 'report',
  game: { title: 'Test Game', imageUrl: null, system: { name: 'System', id: 'system' } },
  emulator: { name: 'Emulator', id: 'emu' },
  performance: { id: 5, label: 'Perfect', rank: 1 },
  author: { id: 'reader', name: 'Alex' },
  successRate: 0.56,
  _count: { comments: 2 },
}
const votes = { upvoteCount: 5, voteCount: 8 }
const brand = { name: 'Brand' }
it.each([
  {
    reportType: 'handheld',
    path: '/listings',
    hardware: { device: { id: 'device', brand, modelName: 'Pocket' } },
    label: 'Brand Pocket',
  },
  {
    reportType: 'pc',
    path: '/pc-listings',
    hardware: {
      cpu: { id: 'cpu', brand, modelName: 'Processor' },
      gpu: { id: 'gpu', brand, modelName: 'Graphics' },
    },
    label: 'Brand Processor / Brand Graphics',
  },
])(
  'shows the latest $reportType report and links its page and author',
  async ({ reportType, path, hardware, label }) => {
    render(<HomeNewestReports />, {
      wrapper: createApiWrapper({
        'reports.featured': () => [{ ...shared, ...votes, reportType, ...hardware }],
      }),
    })
    expect(await screen.findByRole('link', { name: 'Test Game' })).toHaveAttribute(
      'href',
      `${path}/report`,
    )
    expect(screen.getByRole('link', { name: 'Alex' })).toHaveAttribute('href', '/users/reader')
    for (const text of [label, 'System, Emulator', 'Perfect', '5 of 8 found it helpful']) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
    expect(screen.getByText('2 comments')).toBeInTheDocument()
  },
)

it.each([
  { kind: 'Handheld', device: { id: 'device', brand, modelName: 'Pocket' } },
  { kind: 'PC', cpu: { id: 'cpu', brand, modelName: 'Processor' }, gpu: null },
])('counts the helpful votes of the $kind list', async ({ kind, ...hardware }) => {
  const report = { ...shared, ...hardware, upVotes: 5, downVotes: 3, totalVotes: 8 }
  render(<HomeNewestReports />, {
    wrapper: createApiWrapper({
      'reports.featured': () => [],
      'listings.get': () => ({ listings: [report] }),
      'pcListings.get': () => ({ pcListings: [report] }),
    }),
  })
  fireEvent.click(screen.getByRole('radio', { name: kind }))
  expect(await screen.findByText('5 of 8 found it helpful')).toBeInTheDocument()
})
