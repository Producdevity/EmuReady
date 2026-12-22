import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PAGINATION } from '@/data/constants'
import {
  GetHandheldReportsSchema,
  GetPcReportsSchema,
} from '@/features/reports/list/shared/report-list-query.schemas'
import toast from '@/lib/toast'
import { UrlProvider } from '@/test/navigation'
import { useUrlFilterState } from './useUrlFilterState'

vi.mock('next/navigation', () => import('@/test/navigation'))
vi.mock('@/lib/toast', () => ({ default: { warning: vi.fn() } }))
const storage = new Map<string, string>()
const local = {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: vi.fn((key: string, value: string) => storage.set(key, value)),
  removeItem: (key: string) => storage.delete(key),
}
Object.defineProperty(window, 'localStorage', { configurable: true, value: local })
const config = { storageKey: 'page-size', maxLimit: 100, sortFields: ['createdAt'] }

function setQuery(query: Record<string, string>) {
  window.history.replaceState(null, '', `/listings?${new URLSearchParams(query)}`)
}

beforeEach(() => {
  setQuery({})
  storage.clear()
  vi.clearAllMocks()
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe.each([
  { name: 'handheld', config, schema: GetHandheldReportsSchema },
  {
    name: 'PC',
    config: { storageKey: 'pc-page-size', maxLimit: 50, sortFields: ['createdAt'] },
    schema: GetPcReportsSchema,
  },
])('$name report URL pagination', (catalog) => {
  it('keeps a safe calculated offset and normalizes the next page before querying', () => {
    const page = Math.floor(Number.MAX_SAFE_INTEGER / 50) + 1
    setQuery({ page: String(page), limit: '50' })
    const { result } = renderHook(() => useUrlFilterState(catalog.config), { wrapper: UrlProvider })
    expect(result.current.page).toBe(page)
    act(() => setQuery({ page: String(page + 1), limit: '50' }))
    expect(result.current.page).toBe(1)
    expect(
      catalog.schema.safeParse({ page: result.current.page, limit: result.current.limit }).success,
    ).toBe(true)
  })

  it.each([
    { raw: '', page: 1 },
    { raw: '3', page: 3 },
    { raw: '2.7', page: 2 },
    { raw: '0.5', page: 1 },
    { raw: '-2', page: 1 },
    { raw: 'invalid', page: 1 },
    { raw: 'Infinity', page: 1 },
    { raw: '1e30', page: 1 },
  ])('normalizes page=$raw before the query', (testCase) => {
    setQuery({ page: testCase.raw })
    const { result } = renderHook(() => useUrlFilterState(catalog.config), { wrapper: UrlProvider })
    expect(result.current.page).toBe(testCase.page)
    expect(
      catalog.schema.safeParse({ page: result.current.page, limit: result.current.limit }).success,
    ).toBe(true)
  })
})

describe('report page size preference', () => {
  it.each(['0', '-5', '2.5', 'null', '"25"'])(
    'silently defaults an invalid stored page size %s',
    (stored) => {
      storage.set('page-size', stored)
      const { result } = renderHook(() => useUrlFilterState(config), { wrapper: UrlProvider })
      expect(result.current.limit).toBe(PAGINATION.PUBLIC_DEFAULT_LIMIT)
      expect(toast.warning).not.toHaveBeenCalled()
    },
  )

  it('reads a saved page size without mirroring it into local state', () => {
    storage.set('page-size', '25')
    const { result } = renderHook(() => useUrlFilterState(config), { wrapper: UrlProvider })
    expect(result.current.limit).toBe(25)
  })

  it('persists a URL page size and retains it after the URL parameter is removed', () => {
    storage.set('page-size', '25')
    setQuery({ limit: '50' })
    const { result } = renderHook(() => useUrlFilterState(config), { wrapper: UrlProvider })
    expect(result.current.limit).toBe(50)
    expect(storage.get('page-size')).toBe('50')
    act(() => setQuery({}))
    expect(result.current.limit).toBe(50)
  })

  it('does not write the old URL size back over a pending user selection', () => {
    setQuery({ limit: '10' })
    const { result } = renderHook(() => useUrlFilterState(config), { wrapper: UrlProvider })
    act(() => result.current.setLimit(25))
    expect(storage.get('page-size')).toBe('25')
    expect(window.location.search).toBe('?limit=25&page=1')
    expect(result.current.limit).toBe(25)
    expect(storage.get('page-size')).toBe('25')
  })

  it('keeps the requested URL size usable when saving preferences is blocked', () => {
    setQuery({ limit: '50' })
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(local, 'setItem').mockImplementationOnce(() => {
      throw new Error('Storage blocked')
    })
    const { result } = renderHook(() => useUrlFilterState(config), { wrapper: UrlProvider })
    expect(result.current.limit).toBe(50)
    expect(warning).toHaveBeenCalledWith('Failed to save report page size:', expect.any(Error))
  })
})
