import { expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm/client'
import { CpuRepository } from './cpu.repository'
import { CpuService } from './cpu.service'
import type { CpuDeleteGuardRecord, CpuDetailRecord } from './cpu.repository.types'
import type { Actor } from '@/server/auth/actor'

const CPU_ID = '00000000-0000-4000-a000-000000000001'
const BRAND_ID = '00000000-0000-4000-a000-000000000002'
const input = { brandId: BRAND_ID, modelName: 'Core i7-13700K' }

const cpu = {
  id: CPU_ID,
  modelName: 'Core i7-13700K',
  brand: { id: BRAND_ID, name: 'Intel' },
  _count: { pcListings: 4 },
} satisfies CpuDetailRecord

vi.mock('@/server/db', () => ({ prisma: {} }))

function actor(permissions: string[]): Actor {
  return { type: 'user', userId: 'user-id', role: Role.ADMIN, permissions, showNsfw: false }
}

const manager = actor([PERMISSIONS.MANAGE_DEVICES])

function setup(
  found: { conflict?: { id: string } | null; guard?: CpuDeleteGuardRecord | null } = {},
) {
  const repository = new CpuRepository(prisma)
  return {
    service: new CpuService(repository),
    findConflict: vi
      .spyOn(repository, 'findModelNameConflict')
      .mockResolvedValue(found.conflict ?? null),
    findGuard: vi.spyOn(repository, 'findDeleteGuardById').mockResolvedValue(found.guard ?? null),
    create: vi.spyOn(repository, 'create').mockResolvedValue(cpu),
    update: vi.spyOn(repository, 'update').mockResolvedValue(cpu),
    remove: vi.spyOn(repository, 'delete').mockResolvedValue(undefined),
    stats: vi
      .spyOn(repository, 'stats')
      .mockResolvedValue({ total: 5, withListings: 3, withoutListings: 2 }),
  }
}

it('changes CPUs only with the permission to manage devices', async () => {
  const { service, create, update, remove } = setup()
  const viewer = actor([PERMISSIONS.VIEW_STATISTICS])

  await expect(service.create(viewer, input)).rejects.toThrow('manage_devices')
  await expect(service.update(viewer, { id: CPU_ID, ...input })).rejects.toThrow('manage_devices')
  await expect(service.delete(viewer, { id: CPU_ID })).rejects.toThrow('manage_devices')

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
  const { service, create, update } = setup({ conflict: { id: 'other-cpu' } })
  const message = 'A CPU with model name "Core i7-13700K" already exists for this brand'

  await expect(service.create(manager, input)).rejects.toThrow(message)
  await expect(service.update(manager, { id: CPU_ID, ...input })).rejects.toThrow(message)

  expect(create).not.toHaveBeenCalled()
  expect(update).not.toHaveBeenCalled()
})

it('tidies the new name of a CPU and does not compare the CPU with itself', async () => {
  const { service, findConflict, update } = setup()

  await service.update(manager, { ...input, id: CPU_ID, modelName: '  Core   i7-13700K  ' })

  expect(findConflict).toHaveBeenCalledWith({ ...input, excludeId: CPU_ID })
  expect(update).toHaveBeenCalledWith(CPU_ID, input)
})

it('deletes a CPU that nothing uses', async () => {
  const { service, remove } = setup({
    guard: { id: CPU_ID, _count: { pcListings: 0, presets: 0 } },
  })

  await expect(service.delete(manager, { id: CPU_ID })).resolves.toEqual({ success: true })
  expect(remove).toHaveBeenCalledWith(CPU_ID)
})

it.each([
  ['a missing CPU', null, 'CPU not found'],
  ['a CPU in reports and a preset', { pcListings: 3, presets: 1 }, 'used in 4 records'],
  ['a CPU in a preset', { pcListings: 0, presets: 1 }, 'used in 1 records'],
])('refuses to delete %s', async (_case, count, message) => {
  const { service, remove } = setup({ guard: count && { id: CPU_ID, _count: count } })

  await expect(service.delete(manager, { id: CPU_ID })).rejects.toThrow(message)
  expect(remove).not.toHaveBeenCalled()
})
