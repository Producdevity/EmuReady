import { afterEach, describe, expect, it, vi } from 'vitest'
import { createHardwareFilterHandler, createReportFilterHandlers } from './reportFilterHandlers'

const analytics = vi.hoisted(() => ({ select: vi.fn(), clearAll: vi.fn() }))

vi.mock('@/lib/analytics/filterAnalytics', () => ({ filterAnalytics: analytics }))

function createHandlers(reportType: 'handheld' | 'pc') {
  const callbacks = {
    onSystemChange: vi.fn(),
    onEmulatorChange: vi.fn(),
    onPerformanceChange: vi.fn(),
    onClearAll: vi.fn(),
  }
  const handlers = createReportFilterHandlers({
    reportType,
    systems: [{ id: 'sys-1', name: 'GameCube' }],
    emulators: [{ id: 'emu-1', name: 'Dolphin' }],
    performanceScales: [{ id: 3, label: 'Perfect' }],
    ...callbacks,
  })
  return { callbacks, handlers }
}

describe.each(['handheld', 'pc'] as const)('%s report filters', (reportType) => {
  afterEach(() => vi.clearAllMocks())

  it('applies a system change and sends one filter_change with names', () => {
    const { callbacks, handlers } = createHandlers(reportType)

    handlers.handleSystemChange(['sys-1'])

    expect(callbacks.onSystemChange).toHaveBeenCalledWith(['sys-1'])
    expect(analytics.select).toHaveBeenCalledExactlyOnceWith(reportType, 'system', ['GameCube'])
  })

  it('converts performance ids and sends their labels', () => {
    const { callbacks, handlers } = createHandlers(reportType)

    handlers.handlePerformanceChange(['3'])

    expect(callbacks.onPerformanceChange).toHaveBeenCalledWith([3])
    expect(analytics.select).toHaveBeenCalledExactlyOnceWith(reportType, 'performance', ['Perfect'])
  })

  it('clears all filters and sends one clear_all', () => {
    const { callbacks, handlers } = createHandlers(reportType)

    handlers.handleClearAll()

    expect(callbacks.onClearAll).toHaveBeenCalledOnce()
    expect(analytics.clearAll).toHaveBeenCalledExactlyOnceWith(reportType)
  })
})

describe('hardware filters', () => {
  afterEach(() => vi.clearAllMocks())

  it.each([
    ['handheld', 'device', 'Retroid Pocket 5'],
    ['pc', 'cpu', 'Ryzen 7 7800X3D'],
  ] as const)('applies a %s %s change and sends the chosen names', (reportType, filter, name) => {
    const apply = vi.fn()

    createHardwareFilterHandler(reportType, filter, apply)(['id-1'], [{ id: 'id-1', name }])

    expect(apply).toHaveBeenCalledWith(['id-1'])
    expect(analytics.select).toHaveBeenCalledExactlyOnceWith(reportType, filter, [name])
  })
})
