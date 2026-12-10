import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPcFilterHandlers } from './pcFilterHandlers'

const analytics = vi.hoisted(() => ({ select: vi.fn(), clearAll: vi.fn() }))

vi.mock('@/lib/analytics/filterAnalytics', () => ({ filterAnalytics: analytics }))

function createHandlers() {
  const callbacks = {
    onSystemChange: vi.fn(),
    onCpuChange: vi.fn(),
    onGpuChange: vi.fn(),
    onEmulatorChange: vi.fn(),
    onPerformanceChange: vi.fn(),
    onClearAll: vi.fn(),
  }
  const handlers = createPcFilterHandlers({
    systems: [{ id: 'sys-1', name: 'Switch' }],
    emulators: [{ id: 'emu-1', name: 'Eden' }],
    performanceScales: [{ id: 2, label: 'Great' }],
    ...callbacks,
  })
  return { callbacks, handlers }
}

describe('createPcFilterHandlers', () => {
  afterEach(() => vi.clearAllMocks())

  it('applies a CPU change and sends one filter_change with names', () => {
    const { callbacks, handlers } = createHandlers()

    handlers.handleCpuChange(['cpu-1'], [{ id: 'cpu-1', name: 'Ryzen 7 7800X3D' }])

    expect(callbacks.onCpuChange).toHaveBeenCalledWith(['cpu-1'])
    expect(analytics.select).toHaveBeenCalledOnce()
    expect(analytics.select).toHaveBeenCalledWith('pc', 'cpu', ['Ryzen 7 7800X3D'])
  })

  it('converts performance ids and sends their labels', () => {
    const { callbacks, handlers } = createHandlers()

    handlers.handlePerformanceChange(['2'])

    expect(callbacks.onPerformanceChange).toHaveBeenCalledWith([2])
    expect(analytics.select).toHaveBeenCalledWith('pc', 'performance', ['Great'])
  })

  it('clears all filters and sends filter_clear_all once', () => {
    const { callbacks, handlers } = createHandlers()

    handlers.handleClearAll()

    expect(callbacks.onClearAll).toHaveBeenCalledOnce()
    expect(analytics.clearAll).toHaveBeenCalledWith('pc')
  })
})
