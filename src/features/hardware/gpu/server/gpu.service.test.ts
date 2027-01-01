import { expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm/client'
import { GpuRepository } from './gpu.repository'
import { GpuService } from './gpu.service'
import type { GpuDeleteGuardRecord, GpuDetailRecord } from './gpu.repository.types'
import type { Actor } from '@/server/auth/actor'

const GPU_ID = '00000000-0000-4000-a000-000000000001'
const BRAND_ID = '00000000-0000-4000-a000-000000000002'
const input = { brandId: BRAND_ID, modelName: 'GeForce RTX 4090' }

const gpu = {
  id: GPU_ID,
  modelName: 'GeForce RTX 4090',
  brand: { id: BRAND_ID, name: 'NVIDIA' },
  _count: { pcListings: 4 },
} satisfies GpuDetailRecord

vi.mock('@/server/db', () => ({ prisma: {} }))

function actor(permissions: string[]): Actor {
  return { type: 'user', userId: 'user-id', role: Role.ADMIN, permissions, showNsfw: false }
}

const manager = actor([PERMISSIONS.MANAGE_DEVICES])

function setup(
  found: { conflict?: { id: string } | null; guard?: GpuDeleteGuardRecord | null } = {},
) {
  const repository = new GpuRepository(prisma)
  return {
    service: new GpuService(repository),
    findConflict: vi
      .spyOn(repository, 'findModelNameConflict')
      .mockResolvedValue(found.conflict ?? null),
    findGuard: vi.spyOn(repository, 'findDeleteGuardById').mockResolvedValue(found.guard ?? null),
    create: vi.spyOn(repository, 'create').mockResolvedValue(gpu),
    update: vi.spyOn(repository, 'update').mockResolvedValue(gpu),
    remove: vi.spyOn(repository, 'delete').mockResolvedValue(undefined),
    stats: vi
      .spyOn(repository, 'stats')
      .mockResolvedValue({ total: 5, withListings: 3, withoutListings: 2 }),
  }
}

it('changes GPUs only with the permission to manage devices', async () => {
  const { service, create, update, remove } = setup()
  const viewer = actor([PERMISSIONS.VIEW_STATISTICS])

  await expect(service.create(viewer, input)).rejects.toThrow('manage_devices')
  await expect(service.update(viewer, { id: GPU_ID, ...input })).rejects.toThrow('manage_devices')
  await expect(service.delete(viewer, { id: GPU_ID })).rejects.toThrow('manage_devices')

  for (const write of [create, update, remove]) expect(write).not.toHaveBeenCalled()
})

it('shows the statistics only with the permission to view them', async () => {
  const { service } = setup()

  await expect(service.stats(manager)).rejects.toThrow('view_statistics')
  await expect(service.stats(actor([PERMISSIONS.VIEW_STATISTICS]))).resolves.toMatchObject({
    total: 5,
  })
})

it('refuses a model name the brand already has', async () => {
  const { service, create, update } = setup({ conflict: { id: 'other-gpu' } })
  const message = 'A GPU with model name "GeForce RTX 4090" already exists for this brand'

  await expect(service.create(manager, input)).rejects.toThrow(message)
  await expect(service.update(manager, { id: GPU_ID, ...input })).rejects.toThrow(message)

  expect(create).not.toHaveBeenCalled()
  expect(update).not.toHaveBeenCalled()
})

it('tidies the new name of a GPU and does not compare the GPU with itself', async () => {
  const { service, findConflict, update } = setup()

  await service.update(manager, { ...input, id: GPU_ID, modelName: '  GeForce   RTX 4090  ' })

  expect(findConflict).toHaveBeenCalledWith({ ...input, excludeId: GPU_ID })
  expect(update).toHaveBeenCalledWith(GPU_ID, input)
})

it('deletes a GPU that nothing uses', async () => {
  const { service, remove } = setup({
    guard: { id: GPU_ID, _count: { pcListings: 0, presets: 0 } },
  })

  await expect(service.delete(manager, { id: GPU_ID })).resolves.toEqual({ success: true })
  expect(remove).toHaveBeenCalledWith(GPU_ID)
})

it.each([
  ['a missing GPU', null, 'GPU not found'],
  ['a GPU in reports and a preset', { pcListings: 3, presets: 1 }, 'used in 4 records'],
  ['a GPU in a preset', { pcListings: 0, presets: 1 }, 'used in 1 records'],
])('refuses to delete %s', async (_case, count, message) => {
  const { service, remove } = setup({ guard: count && { id: GPU_ID, _count: count } })

  await expect(service.delete(manager, { id: GPU_ID })).rejects.toThrow(message)
  expect(remove).not.toHaveBeenCalled()
})
