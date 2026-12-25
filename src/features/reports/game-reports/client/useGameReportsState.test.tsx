import { act, renderHook } from '@testing-library/react'
import { type PropsWithChildren } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { UrlProvider } from '@/test/navigation'
import { PcOs } from '@orm'
import { useGameReportsState } from './useGameReportsState'

vi.mock('next/navigation', () => import('@/test/navigation'))

const gamePath = '/games/00000000-0000-4000-a000-000000000001'
const deviceId = '00000000-0000-4000-b000-000000000001'
const cpuId = '00000000-0000-4000-b000-000000000002'

function openGame(search: string) {
  window.history.replaceState(null, '', `${gamePath}${search}`)
  return renderHook(() => useGameReportsState(), {
    wrapper: (props: PropsWithChildren) => <UrlProvider>{props.children}</UrlProvider>,
  })
}

function query(): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(window.location.search))
}

describe('game page report state in the address', () => {
  it('reads a shared link', () => {
    const search = new URLSearchParams({
      reports: 'pc',
      page: '3',
      sort: 'performance',
      cpuIds: cpuId,
      os: PcOs.LINUX,
      performanceIds: '1,2',
    })
    const { result } = openGame(`?${search}`)

    expect(result.current).toMatchObject({
      type: 'pc',
      page: 3,
      sort: 'performance',
      cpuIds: [cpuId],
      osList: [PcOs.LINUX],
      performanceIds: [1, 2],
      deviceIds: [],
    })
  })

  it('reads the JSON lists of older links', () => {
    const { result } = openGame(`?deviceIds=${JSON.stringify([deviceId])}&performanceIds=[1,2]`)

    expect(result.current).toMatchObject({ deviceIds: [deviceId], performanceIds: [1, 2] })
  })

  it('falls back to defaults for values it does not know', () => {
    const { result } = openGame('?reports=tablet&page=-2&sort=random&deviceIds=nope&os=DOS')

    expect(result.current).toMatchObject({
      type: null,
      page: 1,
      sort: 'newest',
      deviceIds: [],
      osList: [],
    })
  })

  it('goes back to the first page when a filter or the sort changes', () => {
    const { result } = openGame('?page=4')

    act(() => result.current.setFilter('deviceIds', [deviceId]))
    expect(query()).toEqual({ deviceIds: deviceId })

    act(() => result.current.setPage(2))
    act(() => result.current.setSort('successRate'))
    expect(query()).toEqual({ deviceIds: deviceId, sort: 'successRate' })
  })

  it('keeps newest and the first page out of the address', () => {
    const { result } = openGame('?sort=successRate&page=2')

    act(() => result.current.setSort('newest'))
    act(() => result.current.setPage(1))

    expect(window.location.href).toBe(`${window.location.origin}${gamePath}`)
  })

  it('drops the other type filters and sort when switching type', () => {
    const { result } = openGame(`?deviceIds=${deviceId}&sort=performance&page=2`)

    act(() => result.current.setType('pc'))

    expect(query()).toEqual({ reports: 'pc' })
  })

  it('clears every filter but keeps the type and sort', () => {
    const { result } = openGame(`?reports=pc&sort=performance&cpuIds=${cpuId}&os=${PcOs.LINUX}`)

    act(() => result.current.clearFilters())

    expect(query()).toEqual({ reports: 'pc', sort: 'performance' })
  })
})
