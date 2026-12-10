import { randomUUID } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { coreRouter as handheldRouter } from '@/server/api/routers/listings/core'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { coreRouter as pcRouter } from '@/server/api/routers/pcListings/core'
import { ApprovalStatus, CustomFieldType, PcOs, Role, type User } from '@orm/client'
import {
  catalog,
  createHandheldReport,
  createPcReport,
  createUser,
  db,
  setupNotificationDatabase,
} from './notifications.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

setupNotificationDatabase()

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
        permissions: [],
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

interface Edit {
  notes?: string
  performanceId?: number
  customFieldValues?: { customFieldDefinitionId: string; value: string }[]
}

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

it('returns the full report to the app after an edit', async () => {
  const author = await createUser('author', Role.AUTHOR)
  const id = await handheldReport(author)
  const caller = mobileListingsRouter.createCaller(mobileContext(author))

  const updated = await caller.update({ id, notes: 'Runs well' })
  expect(updated).toMatchObject({ id, notes: 'Runs well' })
  expect(updated).toEqual(await caller.byId({ id }))
})
