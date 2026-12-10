import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { useListedDriverValue } from './useListedDriverValue'

vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn() } }))

const findByFilename = vi.fn()

function mount() {
  const wrapper = createApiWrapper({ 'driverVersions.byFilename': findByFilename })
  return renderHook(() => useListedDriverValue(), { wrapper }).result.current
}

beforeEach(() => {
  findByFilename.mockReset().mockResolvedValue(null)
})

it('turns the filename from a config file into the listed driver', async () => {
  findByFilename.mockResolvedValue({ label: 'Turnip 25', value: 'Turnip 25|||turnip.zip' })
  expect(await mount()('turnip.zip')).toBe('Turnip 25|||turnip.zip')
  expect(findByFilename).toHaveBeenCalledWith({ filename: 'turnip.zip' })
})

it('keeps a filename that is not listed', async () => {
  expect(await mount()('other.zip')).toBe('other.zip')
})

it('keeps the filename when the lookup fails', async () => {
  findByFilename.mockRejectedValue(new Error('Down'))
  expect(await mount()('turnip.zip')).toBe('turnip.zip')
})

it.each(['', '  ', 'Turnip 25|||turnip.zip'])('does not look up "%s"', async (value) => {
  expect(await mount()(value)).toBe(value)
  expect(findByFilename).not.toHaveBeenCalled()
})
