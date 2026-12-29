import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useEmulatorConfigImporter } from './useEmulatorConfigImporter'

const fields = [{ id: 'cache', name: 'disk_shader_cache', label: 'Disk shader cache' }]

function configFile(name: string, text = ''): File {
  const file = new File([text], name)
  Object.defineProperty(file, 'text', { value: async () => text })
  return file
}

describe('useEmulatorConfigImporter', () => {
  it.each([
    ['eden', '[Renderer]\nuse_disk_shader_cache=false', false],
    ['azahar', '[Renderer]\nuse_disk_shader_cache=true', true],
  ] as const)('reads an %s file', async (configType, text, value) => {
    const onResult = vi.fn()
    const { result } = renderHook(() => useEmulatorConfigImporter({ configType, fields }))

    await act(() => result.current.importFile(configFile('Config.INI', text), onResult))

    expect(onResult).toHaveBeenCalledExactlyOnceWith({
      values: [{ id: 'cache', value }],
      warnings: [],
    })
    expect(result.current.error).toBeNull()
  })

  it.each([
    ['eden', 'config.json', 'Choose a .ini file of Eden.'],
    ['gamenative', 'config.ini', 'Choose a .json file of GameNative.'],
    [null, 'config.ini', 'Choose an emulator first.'],
  ] as const)('refuses for %s the file %s', async (configType, name, message) => {
    const onResult = vi.fn()
    const { result } = renderHook(() => useEmulatorConfigImporter({ configType, fields }))

    await act(() => result.current.importFile(configFile(name), onResult))
    expect(result.current.error).toBe(message)
    expect(onResult).not.toHaveBeenCalled()
  })

  it('keeps importing until the last of two files is done', async () => {
    const { result } = renderHook(() => useEmulatorConfigImporter({ configType: 'eden', fields }))
    const work = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]

    act(() => {
      for (const { promise } of work) {
        void result.current.importFile(configFile('config.ini'), () => promise)
      }
    })
    expect(result.current.isImporting).toBe(true)
    await act(async () => work[0].resolve())
    expect(result.current.isImporting).toBe(true)
    await act(async () => work[1].resolve())
    expect(result.current.isImporting).toBe(false)
  })
})
