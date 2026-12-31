import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { HomeDevices } from './HomeDevices'

vi.mock('next/navigation', async () => import('@/test/navigation'))

function device(modelName: string, recentListingCount: number) {
  return { id: modelName, brandName: 'Brand', modelName, socName: null, recentListingCount }
}

it('counts new reports for a period and all reports for all time', async () => {
  render(<HomeDevices />, {
    wrapper: createApiWrapper({
      'listings.statistics': () => ({ devices: 2 }),
      'devices.trendingSummary': () => ({
        thisMonth: [device('Pocket', 1)],
        thisWeek: [],
        allTime: [device('Pocket', 1200), device('Mini', 1)],
      }),
    }),
  })
  expect(await screen.findByRole('link', { name: /Brand Pocket\s*1 new/ })).toBeInTheDocument()

  fireEvent.click(screen.getByRole('radio', { name: 'All time' }))
  expect(screen.getByRole('link', { name: /Brand Pocket\s*1,200 reports/ })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Brand Mini\s*1 report$/ })).toBeInTheDocument()
})
