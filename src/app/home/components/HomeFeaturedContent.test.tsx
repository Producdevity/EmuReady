import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { HomeFeaturedContent } from './HomeFeaturedContent'

vi.mock('next/navigation', async () => import('@/test/navigation'))

const shared = {
  id: 'report',
  game: { title: 'Test Game', imageUrl: null, system: { name: 'System', id: 'system' } },
  emulator: { name: 'Emulator', id: 'emu' },
  performance: { id: 5, label: 'Perfect', rank: 1 },
  author: null,
  successRate: 1,
  voteCount: 5,
  _count: { comments: 2 },
}
const brand = { name: 'Brand' }
it.each([
  {
    reportType: 'handheld',
    path: '/listings',
    hardware: { device: { id: 'device', brand, modelName: 'Pocket' } },
    links: { 'Brand Pocket': 'deviceIds=device' },
  },
  {
    reportType: 'pc',
    path: '/pc-listings',
    hardware: {
      cpu: { id: 'cpu', brand, modelName: 'Processor' },
      gpu: { id: 'gpu', brand, modelName: 'Graphics' },
    },
    links: { 'Brand Processor': 'cpuIds=cpu', 'Brand Graphics': 'gpuIds=gpu' },
  },
])(
  'links the latest $reportType report and its list filters',
  async ({ reportType, path, hardware, links }) => {
    render(<HomeFeaturedContent />, {
      wrapper: createApiWrapper({
        'reports.featured': () => [{ ...shared, reportType, ...hardware }],
      }),
    })
    expect(await screen.findByRole('link', { name: 'Test Game' })).toHaveAttribute(
      'href',
      `${path}/report`,
    )
    for (const [name, query] of Object.entries({
      System: 'systemIds=system',
      Emulator: 'emulatorIds=emu',
      Perfect: 'performanceIds=5',
      ...links,
    })) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', `${path}?${query}`)
    }
  },
)
