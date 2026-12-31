import { render, screen } from '@testing-library/react'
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
  successRate: 0.8,
  voteCount: 5,
  _count: { comments: 2 },
}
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
        'reports.featured': () => [{ ...shared, reportType, ...hardware }],
      }),
    })
    expect(await screen.findByRole('link', { name: 'Test Game' })).toHaveAttribute(
      'href',
      `${path}/report`,
    )
    expect(screen.getByRole('link', { name: 'Alex' })).toHaveAttribute('href', '/users/reader')
    for (const text of [label, 'System, Emulator', 'Perfect', '4 of 5 found it helpful']) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
    expect(screen.getByText('2 comments')).toBeInTheDocument()
  },
)
