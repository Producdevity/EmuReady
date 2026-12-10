import { afterEach, describe, expect, it, vi } from 'vitest'
import { createListingsFilterHandlers } from './listingsFilterHandlers'

const analytics = vi.hoisted(() => ({ select: vi.fn(), clearAll: vi.fn() }))

vi.mock('@/lib/analytics/filterAnalytics', () => ({ filterAnalytics: analytics }))

function createHandlers() {
  const callbacks = {
    onSystemChange: vi.fn(),
    onDeviceChange: vi.fn(),
    onSocChange: vi.fn(),
    onEmulatorChange: vi.fn(),
    onPerformanceChange: vi.fn(),
    onClearAll: vi.fn(),
  }
  const handlers = createListingsFilterHandlers({
    systems: [{ id: 'sys-1', name: 'GameCube' }],
    emulators: [{ id: 'emu-1', name: 'Dolphin' }],
    performanceScales: [{ id: 3, label: 'Perfect' }],
    ...callbacks,
  })
  return { callbacks, handlers }
}

describe('createListingsFilterHandlers', () => {
  afterEach(() => vi.clearAllMocks())

  it('applies a system change and sends one filter_change with names', () => {
    const { callbacks, handlers } = createHandlers()

    handlers.handleSystemChange(['sys-1'])

    expect(callbacks.onSystemChange).toHaveBeenCalledWith(['sys-1'])
    expect(analytics.select).toHaveBeenCalledOnce()
    expect(analytics.select).toHaveBeenCalledWith('handheld', 'system', ['GameCube'])
  })

  it('converts performance ids and sends their labels', () => {
    const { callbacks, handlers } = createHandlers()

    handlers.handlePerformanceChange(['3'])

    expect(callbacks.onPerformanceChange).toHaveBeenCalledWith([3])
    expect(analytics.select).toHaveBeenCalledWith('handheld', 'performance', ['Perfect'])
  })

  it('sends device names from the selected options', () => {
    const { callbacks, handlers } = createHandlers()

    handlers.handleDeviceChange(['dev-1'], [{ id: 'dev-1', name: 'Retroid Pocket 5' }])

    expect(callbacks.onDeviceChange).toHaveBeenCalledWith(['dev-1'])
    expect(analytics.select).toHaveBeenCalledWith('handheld', 'device', ['Retroid Pocket 5'])
  })

  it('clears all filters and sends filter_clear_all once', () => {
    const { callbacks, handlers } = createHandlers()

    handlers.handleClearAll()

    expect(callbacks.onClearAll).toHaveBeenCalledOnce()
    expect(analytics.clearAll).toHaveBeenCalledWith('handheld')
  })
})
