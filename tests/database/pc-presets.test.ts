import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mobilePcPresetsRouter } from '@/server/api/routers/mobile/pcPresets'
import { coreRouter } from '@/server/api/routers/pcListings/core'
import { PcOs, Role } from '@orm'
import { createRepositoryFixtures } from './repository.fixtures'
import type { PcPresetSchema } from '@/features/reports/pc-presets/shared/pc-preset.schemas'
import type { User } from '@orm/client'
import type { z } from 'zod'

const fixtures = createRepositoryFixtures('pc-presets')
const db = fixtures.db

let owner: User
let other: User
let cpuId: string
let gpuId: string

beforeAll(async () => {
  owner = await fixtures.createUser()
  other = await fixtures.createUser()
  cpuId = (await fixtures.createCpu()).id
  const brand = await fixtures.createBrand()
  gpuId = (
    await db.gpu.create({ data: { brandId: brand.id, modelName: fixtures.nextName('gpu') } })
  ).id
})

afterAll(async () => {
  await db.userPcPreset.deleteMany({ where: { userId: { in: [owner.id, other.id] } } })
  await fixtures.cleanup()
})

function context(user: User) {
  return {
    prisma: db,
    headers: new Headers(),
    session: {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: Role.USER,
        permissions: [],
        showNsfw: false,
      },
    },
  }
}

const transports = [
  {
    kind: 'web',
    caller: (user: User) => coreRouter.createCaller(context(user)).presets,
  },
  {
    kind: 'mobile',
    caller: (user: User) =>
      mobilePcPresetsRouter.createCaller({ ...context(user), apiKey: null, viewerId: user.id }),
  },
] as const

let presetCount = 0
function nextPresetName() {
  presetCount += 1
  return `Preset ${presetCount}`
}

function presetInput(extra: { gpuId?: string | null } = {}) {
  return {
    name: nextPresetName(),
    cpuId,
    memorySize: 16,
    os: PcOs.LINUX,
    osVersion: '6.12',
    ...extra,
  }
}

function updateFields(preset: z.output<typeof PcPresetSchema>) {
  return {
    id: preset.id,
    name: preset.name,
    cpuId: preset.cpuId,
    memorySize: preset.memorySize,
    os: preset.os,
    osVersion: preset.osVersion,
  }
}

describe.each(transports)('$kind PC presets without a GPU', ({ caller }) => {
  it('creates a preset with the GPU left out', async () => {
    const created = await caller(owner).create(presetInput())

    expect(created).toMatchObject({ gpuId: null, gpu: null })
    await expect(db.userPcPreset.findUnique({ where: { id: created.id } })).resolves.toMatchObject({
      gpuId: null,
    })
  })

  it('creates a preset with a null GPU', async () => {
    const created = await caller(owner).create(presetInput({ gpuId: null }))

    expect(created).toMatchObject({ gpuId: null, gpu: null })
  })

  it('creates a preset with a GPU', async () => {
    const created = await caller(owner).create(presetInput({ gpuId }))

    expect(created).toMatchObject({ gpuId, gpu: { id: gpuId } })
  })

  it('clears the GPU when the update sends null', async () => {
    const preset = await caller(owner).create(presetInput({ gpuId }))

    const updated = await caller(owner).update({ ...updateFields(preset), gpuId: null })

    expect(updated).toMatchObject({ gpuId: null, gpu: null })
    await expect(db.userPcPreset.findUnique({ where: { id: preset.id } })).resolves.toMatchObject({
      gpuId: null,
    })
  })

  it('keeps the GPU when the update leaves it out', async () => {
    const preset = await caller(owner).create(presetInput({ gpuId }))

    const updated = await caller(owner).update({
      ...updateFields(preset),
      name: nextPresetName(),
    })

    expect(updated).toMatchObject({ gpuId, gpu: { id: gpuId } })
  })

  it('sets a GPU on a preset that had none', async () => {
    const preset = await caller(owner).create(presetInput())

    const updated = await caller(owner).update({ ...updateFields(preset), gpuId })

    expect(updated).toMatchObject({ gpuId })
  })

  it('still refuses an unknown GPU on create and update', async () => {
    const unknown = '00000000-0000-4000-a000-0000000000ff'
    const preset = await caller(owner).create(presetInput())

    await expect(caller(owner).create(presetInput({ gpuId: unknown }))).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await expect(
      caller(owner).update({ ...updateFields(preset), gpuId: unknown }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it("still refuses another user's preset", async () => {
    const preset = await caller(owner).create(presetInput({ gpuId }))

    await expect(
      caller(other).update({ ...updateFields(preset), gpuId: null }),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(db.userPcPreset.findUnique({ where: { id: preset.id } })).resolves.toMatchObject({
      gpuId,
    })
  })
})
