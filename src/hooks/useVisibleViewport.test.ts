import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useVisibleViewport } from './useVisibleViewport'

afterEach(() => vi.unstubAllGlobals())

function stubViewport(initial: { height: number; offsetTop: number; scale: number }) {
  const viewport = Object.assign(new EventTarget(), initial)
  vi.stubGlobal('visualViewport', viewport)
  return (change: Partial<typeof initial>) =>
    act(() => {
      Object.assign(viewport, change)
      viewport.dispatchEvent(new Event('resize'))
    })
}

it('follows the part of the screen above the touch keyboard', () => {
  const change = stubViewport({ height: 800, offsetTop: 0, scale: 1 })
  const { result } = renderHook(() => useVisibleViewport())
  expect(result.current).toEqual({ height: 800, top: 0 })

  change({ height: 450, offsetTop: 60 })
  expect(result.current).toEqual({ height: 450, top: 60 })
})

it('ignores zooming in, so a zoomed dialog keeps its size', () => {
  const change = stubViewport({ height: 800, offsetTop: 0, scale: 1 })
  const { result } = renderHook(() => useVisibleViewport())

  change({ height: 400, offsetTop: 120, scale: 2 })
  expect(result.current).toEqual({ height: window.innerHeight, top: 0 })
})

it('uses the window where the visual viewport is not supported', () => {
  vi.stubGlobal('visualViewport', null)
  const { result } = renderHook(() => useVisibleViewport())
  expect(result.current).toEqual({ height: window.innerHeight, top: 0 })
})
