import { expect, it } from 'vitest'
import { translateCpuWriteError } from './cpu.errors'

it.each([
  ['create', 'P2003', 'Device brand not found'],
  ['update', 'P2003', 'Device brand not found'],
  ['delete', 'P2003', 'Cannot delete CPU as it is currently in use'],
  ['update', 'P2025', 'CPU not found'],
  ['delete', 'P2025', 'CPU not found'],
] as const)('explains why a CPU %s failed with %s', (action, code, message) => {
  const error = Object.assign(new Error(code), { code })

  expect(() => translateCpuWriteError(error, { action })).toThrow(message)
})
