import { randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { type z } from 'zod'
import { type UpdatePcListingSchema } from '@/schemas/mobile'
import { coreRouter as handheldRouter } from '@/server/api/routers/listings/core'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { coreRouter as pcRouter } from '@/server/api/routers/pcListings/core'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, CustomFieldType, PcOs, Role, type User } from '@orm/client'
import { getBackendPid, waitUntilBlockedBy } from './locks'
import {
  catalog,
  createHandheldReport,
  createHardware,
  createPcReport,
  createUser,
  db,
  setupNotificationDatabase,
} from './notifications.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

setupNotificationDatabase()

afterEach(async () => {
  await db.customFieldDefinition.updateMany({
    where: { emulatorId: catalog().emulator.id },
    data: { isRequired: false },
  })
})

const HOUR = 60 * 60 * 1000

function context(user: User) {
  return {
    prisma: db,
    headers: new Headers(),
    session: {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions: [PERMISSIONS.CREATE_LISTING],
        showNsfw: false,
      },
    },
  }
}

function mobileContext(user: User) {
  return { ...context(user), apiKey: null, viewerId: user.id }
}

async function handheldReport(author: User) {
  return (await createHandheldReport(author, ApprovalStatus.PENDING)).listing.id
}

async function pcReport(author: User) {
  const { pcListing } = await createPcReport(author)
  await db.pcListing.update({
    where: { id: pcListing.id },
    data: { status: ApprovalStatus.PENDING },
  })
  return pcListing.id
}

type Edit = Pick<
  z.input<typeof UpdatePcListingSchema>,
  'notes' | 'performanceId' | 'customFieldValues'
>

const endpoints = [
  {
    name: 'website, handheld',
    create: handheldReport,
    update: (user: User, id: string, edit: Edit) =>
      handheldRouter
        .createCaller(context(user))
        .update({ id, performanceId: catalog().performance.id, ...edit }),
    setStatus: (id: string, status: ApprovalStatus, processedAt: Date) =>
      db.listing.update({ where: { id }, data: { status, processedAt } }),
    read: (id: string) =>
      db.listing.findUniqueOrThrow({ where: { id }, include: { customFieldValues: true } }),
  },
  {
    name: 'app, handheld',
    create: handheldReport,
    update: (user: User, id: string, edit: Edit) =>
      mobileListingsRouter.createCaller(mobileContext(user)).update({ id, ...edit }),
    setStatus: (id: string, status: ApprovalStatus, processedAt: Date) =>
      db.listing.update({ where: { id }, data: { status, processedAt } }),
    read: (id: string) =>
      db.listing.findUniqueOrThrow({ where: { id }, include: { customFieldValues: true } }),
  },
  {
    name: 'website, PC',
    create: pcReport,
    update: (user: User, id: string, edit: Edit) =>
      pcRouter.createCaller(context(user)).update({
        id,
        performanceId: catalog().performance.id,
        memorySize: 32,
        os: PcOs.WINDOWS,
        osVersion: '11',
        ...edit,
      }),
    setStatus: (id: string, status: ApprovalStatus, processedAt: Date) =>
      db.pcListing.update({ where: { id }, data: { status, processedAt } }),
    read: (id: string) =>
      db.pcListing.findUniqueOrThrow({ where: { id }, include: { customFieldValues: true } }),
  },
  {
    name: 'mobile API, PC',
    create: pcReport,
    update: (user: User, id: string, edit: Edit) =>
      mobilePcListingsRouter.createCaller(mobileContext(user)).update({ id, ...edit }),
    setStatus: (id: string, status: ApprovalStatus, processedAt: Date) =>
      db.pcListing.update({ where: { id }, data: { status, processedAt } }),
    read: (id: string) =>
      db.pcListing.findUniqueOrThrow({ where: { id }, include: { customFieldValues: true } }),
  },
]

describe.each(endpoints)('editing a report: $name', (endpoint) => {
  it('follows the same time limit and owner rules', async () => {
    const author = await createUser('author', Role.AUTHOR)
    const stranger = await createUser('stranger', Role.AUTHOR)
    const moderator = await createUser('moderator', Role.MODERATOR)
    const id = await endpoint.create(author)

    await expect(endpoint.update(stranger, id, { notes: 'Not mine' })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(endpoint.update(author, id, { notes: 'Pending' })).resolves.toMatchObject({ id })

    await endpoint.setStatus(id, ApprovalStatus.APPROVED, new Date(Date.now() - HOUR / 2))
    await endpoint.update(author, id, { notes: 'Just approved' })
    expect((await endpoint.read(id)).notes).toBe('Just approved')

    await endpoint.setStatus(id, ApprovalStatus.APPROVED, new Date(Date.now() - 2 * HOUR))
    await expect(endpoint.update(author, id, { notes: 'Too late' })).rejects.toThrow('60 minutes')
    await endpoint.setStatus(id, ApprovalStatus.REJECTED, new Date())
    await expect(endpoint.update(author, id, { notes: 'Rejected' })).rejects.toThrow('Rejected')
    expect((await endpoint.read(id)).notes).toBe('Just approved')

    await endpoint.update(moderator, id, { notes: 'Moderated' })
    expect((await endpoint.read(id)).notes).toBe('Moderated')
  })

  it('checks the answers and saves nothing when one is wrong', async () => {
    const author = await createUser('author', Role.AUTHOR)
    const id = await endpoint.create(author)
    const field = await db.customFieldDefinition.create({
      data: {
        emulatorId: catalog().emulator.id,
        name: randomUUID(),
        label: 'Driver',
        type: CustomFieldType.SELECT,
        options: [{ value: 'turnip', label: 'Turnip' }],
      },
    })
    const answer = (value: string) => [{ customFieldDefinitionId: field.id, value }]

    await endpoint.update(author, id, { notes: 'First', customFieldValues: answer('turnip') })
    await endpoint.update(author, id, { notes: 'Notes only' })
    await expect(
      endpoint.update(author, id, { notes: 'Wrong', customFieldValues: answer('nope') }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(endpoint.update(author, id, { performanceId: 2_000_000 })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })

    const saved = await endpoint.read(id)
    expect(saved.notes).toBe('Notes only')
    expect(saved.customFieldValues).toMatchObject([{ value: 'turnip' }])
  })
})

describe.each([
  {
    name: 'handheld',
    create: handheldReport,
    router: mobileListingsRouter,
    vote: (userId: string, listingId: string) =>
      db.vote.create({ data: { userId, listingId, value: true } }),
    fixedField: 'deviceId',
  },
  {
    name: 'PC',
    create: pcReport,
    router: mobilePcListingsRouter,
    vote: (userId: string, pcListingId: string) =>
      db.pcListingVote.create({ data: { userId, pcListingId, value: true } }),
    fixedField: 'cpuId',
  },
])('the mobile update endpoint: $name', (report) => {
  async function createReportWithAnswer() {
    const author = await createUser('author', Role.AUTHOR)
    const id = await report.create(author)
    const field = await db.customFieldDefinition.create({
      data: {
        emulatorId: catalog().emulator.id,
        name: randomUUID(),
        label: 'Driver',
        type: CustomFieldType.TEXT,
      },
    })
    const caller = report.router.createCaller(mobileContext(author))
    await caller.update({
      id,
      customFieldValues: [{ customFieldDefinitionId: field.id, value: 'Turnip' }],
    })
    return { author, id, field, caller }
  }

  it('returns the same report as the detail endpoint, with the answers and the own vote', async () => {
    const { author, id, caller } = await createReportWithAnswer()
    await report.vote(author.id, id)

    const updated = await caller.update({ id, notes: 'Runs well' })
    expect(updated).toMatchObject({
      id,
      notes: 'Runs well',
      userVote: true,
      customFieldValues: [{ value: 'Turnip' }],
    })
    expect(updated).toEqual(await caller.byId({ id }))
  })

  it('removes an answer that is left empty', async () => {
    const { id, field, caller } = await createReportWithAnswer()
    const updated = await caller.update({
      id,
      customFieldValues: [{ customFieldDefinitionId: field.id }],
    })
    expect(updated).toMatchObject({ customFieldValues: [] })
  })

  it.each(Object.values(CustomFieldType))(
    'refuses a required %s answer without a value',
    async (type) => {
      const { id, field, caller } = await createReportWithAnswer()
      await db.customFieldDefinition.update({
        where: { id: field.id },
        data: { type, isRequired: true },
      })
      const answer = { customFieldDefinitionId: field.id }
      for (const customFieldValues of [[answer], [{ ...answer, value: null }]]) {
        await expect(caller.update({ id, customFieldValues })).rejects.toThrow('Driver')
      }
      expect(await caller.byId({ id })).toMatchObject({ customFieldValues: [{ value: 'Turnip' }] })
    },
  )

  it('refuses a request that changes what the report is about', async () => {
    const { id, caller } = await createReportWithAnswer()
    const request = { id, notes: 'Other hardware', [report.fixedField]: randomUUID() }
    await expect(caller.update(request)).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    expect((await caller.byId({ id })).notes).toBeNull()
  })
})

describe.each(endpoints)('a decision during an edit: $name', (endpoint) => {
  it('refuses the edit when the report is rejected first', async () => {
    const author = await createUser('author', Role.AUTHOR)
    const id = await endpoint.create(author)
    const decision = { status: ApprovalStatus.REJECTED, processedAt: new Date() }

    let edit: Promise<PromiseSettledResult<unknown>[]> | undefined
    try {
      await db.$transaction(async (tx) => {
        const pid = await getBackendPid(tx)
        await tx.listing.updateMany({ where: { id }, data: decision })
        await tx.pcListing.updateMany({ where: { id }, data: decision })
        edit = Promise.allSettled([endpoint.update(author, id, { notes: 'Too late' })])
        await waitUntilBlockedBy(db, pid)
      })
    } finally {
      await edit
    }

    expect(await edit).toMatchObject([
      { status: 'rejected', reason: { message: expect.stringContaining('Rejected') } },
    ])
    expect((await endpoint.read(id)).notes).toBeNull()
  })
})

describe('creating a PC report', () => {
  it('asks for required settings and leaves blank optional ones out', async () => {
    const author = await createUser('author', Role.AUTHOR)
    const { game } = await createHardware()
    const field = await db.customFieldDefinition.create({
      data: {
        emulatorId: catalog().emulator.id,
        name: randomUUID(),
        label: 'Driver',
        type: CustomFieldType.TEXT,
        isRequired: true,
      },
    })
    const website = await db.customFieldDefinition.create({
      data: {
        emulatorId: catalog().emulator.id,
        name: randomUUID(),
        label: 'Source',
        type: CustomFieldType.URL,
      },
    })
    const create = (value?: string, source = '   ') =>
      mobilePcListingsRouter.createCaller(mobileContext(author)).create({
        gameId: game.id,
        cpuId: catalog().cpu.id,
        emulatorId: catalog().emulator.id,
        performanceId: catalog().performance.id,
        memorySize: 32,
        os: PcOs.WINDOWS,
        osVersion: '11',
        customFieldValues: [
          { customFieldDefinitionId: website.id, value: source },
          ...(value ? [{ customFieldDefinitionId: field.id, value }] : []),
        ],
      })

    await expect(create()).rejects.toThrow('Driver')
    await expect(create('Turnip', 'not a link')).rejects.toThrow('valid URL')
    expect(await db.pcListing.count({ where: { gameId: game.id } })).toBe(0)

    const created = await create('Turnip')
    const answers = await db.pcListingCustomFieldValue.findMany({
      where: { pcListingId: created.id },
    })
    expect(answers).toMatchObject([{ customFieldDefinitionId: field.id, value: 'Turnip' }])
  })
})

describe('the mobile PC detail endpoint', () => {
  it('hides a rejected report from everyone but moderators', async () => {
    const author = await createUser('author', Role.AUTHOR)
    const viewer = await createUser('viewer', Role.USER)
    const moderator = await createUser('moderator', Role.MODERATOR)
    const id = await pcReport(author)
    await db.pcListing.update({ where: { id }, data: { status: ApprovalStatus.REJECTED } })

    for (const user of [author, viewer]) {
      await expect(
        mobilePcListingsRouter.createCaller(mobileContext(user)).byId({ id }),
      ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    }
    await expect(
      mobilePcListingsRouter.createCaller(mobileContext(moderator)).byId({ id }),
    ).resolves.toMatchObject({ id })
  })
})
