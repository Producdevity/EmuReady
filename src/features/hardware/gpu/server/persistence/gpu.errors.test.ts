import { expect, it } from 'vitest'
import { translateGpuWriteError } from './gpu.errors'

it.each([
  ['create', 'P2003', 'Device brand not found'],
  ['update', 'P2003', 'Device brand not found'],
  ['delete', 'P2003', 'Cannot delete GPU as it is currently in use'],
  ['update', 'P2025', 'GPU not found'],
  ['delete', 'P2025', 'GPU not found'],
] as const)('explains why a GPU %s failed with %s', (action, code, message) => {
  const error = Object.assign(new Error(code), { code })

  expect(() => translateGpuWriteError(error, { action })).toThrow(message)
})
