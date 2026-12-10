import { randomUUID } from 'node:crypto'
import { setTimeout } from 'node:timers/promises'
import { afterAll, beforeAll } from 'vitest'
import { NotificationInboxService } from '@/features/notifications/server/inbox/notification-inbox.service'
import {
  type NotificationDraft,
  NotificationRecipientRepository,
} from '@/features/notifications/server/recipients/notification-recipient.repository'
import {
  MAX_ATTEMPTS,
  NotificationWorker,
} from '@/features/notifications/server/worker/notification.worker'
import {
  recordReportDecision,
  recordReportVoted,
} from '@/server/notifications/events/report-events'
import { createPrismaClient } from '@/server/prisma-client'
import {
  ApprovalStatus,
  NotificationEventStatus,
  NotificationEventType,
  NotificationType,
  PcOs,
  type Prisma,
  Role,
  type User,
} from '@orm/client'

const databaseUrl = new URL(process.env.DATABASE_URL ?? '')
if (
  !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
  databaseUrl.pathname !== '/emuready_test'
) {
  throw new Error('Database tests require the disposable localhost emuready_test database')
}

// Every test creates its own users and reports under this prefix, so tests run in any order and
// alone (`-t`). Rows are removed by prefix after the run.
export const db = createPrismaClient()
export const worker = new NotificationWorker(db)
export const inbox = new NotificationInboxService(db)
export const prefix = `notifications-${randomUUID()}`
const ALL_EVENT_TYPES = Object.values(NotificationEventType)
const actorlessEventIds: string[] = []
let sequence = 0

// Events without an actor or subject in this run are removed by id.
export function trackActorlessEvent(eventId: string) {
  actorlessEventIds.push(eventId)
}

export function nextId() {
  sequence += 1
  return `${prefix}-${sequence}`
}

export function claimArgs(knownTypes: NotificationEventType[] = ALL_EVENT_TYPES) {
  return { limit: 20, leaseSeconds: 60, knownTypes, maxAttempts: MAX_ATTEMPTS }
}

// Leases and due times set here are a day from now, not seconds: Prisma writes UTC, while the SQL
// compares with now() in the database session's time zone.
export function daysAgo(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
}

export async function createUser(name: string, role: Role = Role.USER) {
  const id = nextId()
  return db.user.create({
    data: { clerkId: id, email: `${id}@example.invalid`, name, role },
  })
}

export async function createUsers(...names: string[]) {
  return Promise.all(names.map((name) => createUser(name)))
}

export async function turnOn(user: User, ...types: NotificationType[]) {
  await db.notificationPreference.createMany({
    data: types.map((type) => ({ userId: user.id, type, inAppEnabled: true })),
  })
}

let currentCatalog: Awaited<ReturnType<typeof createCatalog>> | undefined

export function catalog() {
  if (!currentCatalog) throw new Error('setupNotificationDatabase() sets up the catalog')
  return currentCatalog
}

// Rows every report shares. Reports, games and devices are created per test.
async function createCatalog() {
  const emulator = await db.emulator.create({ data: { name: `${prefix}-Dolphin` } })
  const performance = await db.performanceScale.create({ data: { label: prefix, rank: 1 } })
  const pcBrand = await db.deviceBrand.create({ data: { name: `${prefix}-AMD` } })
  const cpu = await db.cpu.create({ data: { brandId: pcBrand.id, modelName: 'Ryzen 7 7800X3D' } })
  return { emulator, performance, pcBrand, cpu }
}

async function createGame() {
  const system = await db.system.create({ data: { name: nextId() } })
  return db.game.create({ data: { title: 'Metroid Prime', systemId: system.id } })
}

// A game the catalog emulator supports, and a device with its SoC.
export async function createHardware() {
  const game = await createGame()
  await db.emulator.update({
    where: { id: catalog().emulator.id },
    data: { systems: { connect: { id: game.systemId } } },
  })
  const brand = await db.deviceBrand.create({ data: { name: nextId() } })
  const soc = await db.soC.create({ data: { name: nextId(), manufacturer: 'Test' } })
  const device = await db.device.create({
    data: { brandId: brand.id, modelName: 'Pocket 5', socId: soc.id },
  })
  return { game, brand, soc, device }
}

export async function createHandheldReport(
  author: User,
  status: ApprovalStatus = ApprovalStatus.APPROVED,
) {
  const hardware = await createHardware()
  const listing = await createListing(
    author,
    { gameId: hardware.game.id, deviceId: hardware.device.id },
    status,
  )
  return { ...hardware, listing, setup: `Metroid Prime on ${hardware.brand.name} Pocket 5` }
}

export async function createListing(
  author: User,
  target: { gameId: string; deviceId: string },
  status: ApprovalStatus = ApprovalStatus.APPROVED,
) {
  return db.listing.create({
    data: {
      ...target,
      emulatorId: catalog().emulator.id,
      performanceId: catalog().performance.id,
      authorId: author.id,
      status,
    },
  })
}

export async function createPcReport(author: User) {
  const game = await createGame()
  const pcListing = await db.pcListing.create({
    data: {
      gameId: game.id,
      emulatorId: catalog().emulator.id,
      performanceId: catalog().performance.id,
      authorId: author.id,
      status: ApprovalStatus.APPROVED,
      memorySize: 32,
      cpuId: catalog().cpu.id,
      gpuId: null,
      os: PcOs.WINDOWS,
      osVersion: '11',
    },
  })
  return { game, pcListing }
}

export async function drain() {
  while ((await worker.runOnce()) > 0) {
    // Keep claiming until the queue is empty.
  }
}

export async function vote(
  userId: string,
  listingId: string,
  options: { value?: boolean; listingType?: 'handheld' | 'pc' } = {},
) {
  await db.$transaction((tx) =>
    recordReportVoted(tx, {
      listingId,
      listingType: options.listingType ?? 'handheld',
      userId,
      action: 'created',
      value: options.value ?? true,
    }),
  )
}

// Events recorded in the same millisecond are processed in any order, so each vote is processed
// before the next where a test checks which actor is newest.
export async function voteInOrder(
  listingId: string,
  voters: User[],
  listingType: 'handheld' | 'pc' = 'handheld',
) {
  for (const voter of voters) {
    await vote(voter.id, listingId, { listingType })
    await drain()
  }
}

export async function notificationsFor(userId: string, type: NotificationType) {
  return db.notification.findMany({ where: { userId, type }, orderBy: { createdAt: 'asc' } })
}

// Newest actor first, as the inbox renders them.
export async function actorIds(notificationId: string | undefined) {
  const actors = await db.notificationActor.findMany({
    where: { notificationId },
    orderBy: { createdAt: 'desc' },
    select: { userId: true },
  })
  return actors.map((actor) => actor.userId)
}

export async function inboxItem(userId: string, id: string | undefined) {
  const page = await inbox.list(userId, { limit: 50 })
  return page.notifications.find((item) => item.id === id)
}

export async function approve(listingId: string, moderator: User) {
  await db.$transaction((tx) =>
    recordReportDecision(tx, {
      reportType: 'handheld',
      reportId: listingId,
      actorId: moderator.id,
      status: ApprovalStatus.APPROVED,
      reason: null,
    }),
  )
}

export const ANNOUNCEMENT_PARAMS = {
  kind: 'announcement',
  title: 'Hello',
  message: 'World',
  actionUrl: null,
} as const

export function announcementDraft(eventId: string, userIds: string[]): NotificationDraft {
  return {
    eventId,
    audience: { kind: 'users', userIds },
    type: NotificationType.FEATURE_ANNOUNCEMENT,
    groupKey: null,
    params: ANNOUNCEMENT_PARAMS,
    actorId: null,
    applyBanFilter: true,
    applyBlockFilter: false,
    skipBannedActor: false,
    mutedListingId: null,
    mutedPcListingId: null,
  }
}

// An event as the worker holds it after a claim with the given attempt count. Its params are
// invalid, so a drain that reclaims it never delivers it.
export async function createClaimedEvent(attempts: number) {
  const event = await db.notificationEvent.create({
    data: {
      type: NotificationEventType.ANNOUNCEMENT,
      actorId: null,
      params: {},
      status: NotificationEventStatus.PROCESSING,
      attempts,
      lockedUntil: daysAgo(-1),
    },
  })
  trackActorlessEvent(event.id)
  return event
}

export async function createProcessedEvent(status: NotificationEventStatus, processedAt: Date) {
  const event = await db.notificationEvent.create({
    data: {
      type: NotificationEventType.ANNOUNCEMENT,
      actorId: null,
      params: {},
      status,
      processedAt,
    },
  })
  trackActorlessEvent(event.id)
  return event
}

// Writes the draft for a fresh claimed event through insertNotifications and returns the users
// who received a notification.
export async function deliver(
  draft: Partial<Omit<NotificationDraft, 'eventId'>>,
  chunkSize?: number,
) {
  const event = await createClaimedEvent(1)
  const full = { ...announcementDraft(event.id, []), ...draft }
  const recipients = new NotificationRecipientRepository(db)
  if (chunkSize === undefined) await recipients.insert(full, 1)
  else await recipients.insertInChunks(full, 1, chunkSize, async () => {})
  const rows = await db.notificationDelivery.findMany({
    where: { eventId: event.id },
    select: { userId: true },
  })
  return rows.map((row) => row.userId)
}

// Runs operation in a transaction that stays open until release() is called. ready resolves with
// the transaction's backend pid once operation has run.
export function holdTransaction(operation: (tx: Prisma.TransactionClient) => Promise<void>) {
  const ready = Promise.withResolvers<number>()
  const release = Promise.withResolvers<void>()
  const done = db.$transaction(
    async (tx) => {
      await operation(tx)
      const [row] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`
      ready.resolve(row?.pid ?? 0)
      await release.promise
    },
    { timeout: 20_000 },
  )
  done.catch(ready.reject)
  return {
    ready: ready.promise,
    release: () => {
      release.resolve()
      return done
    },
  }
}

// Resolves once a statement of another session waits for a lock held by blockingPid.
export async function waitUntilBlockedBy(blockingPid: number) {
  const deadline = Date.now() + 5_000
  while (Date.now() < deadline) {
    const [row] = await db.$queryRaw<{ blocked: boolean }[]>`
      SELECT EXISTS (
        SELECT 1 FROM pg_stat_activity WHERE ${blockingPid} = ANY(pg_blocking_pids(pid))
      ) AS blocked
    `
    if (row?.blocked) return
    await setTimeout(10)
  }
  throw new Error(`No statement waited for a lock held by ${blockingPid}`)
}

export function names(users: User[], ids: string[]) {
  return users
    .filter((user) => ids.includes(user.id))
    .map((user) => user.name)
    .sort()
}

// Registers the shared setup and the cleanup by prefix in the calling test file.
export function setupNotificationDatabase() {
  beforeAll(async () => {
    await drain()
    currentCatalog = await createCatalog()
  })

  afterAll(async () => {
    const users = await db.user.findMany({
      where: { clerkId: { startsWith: prefix } },
      select: { id: true },
    })
    const userIds = users.map((user) => user.id)
    const listings = await db.listing.findMany({
      where: { authorId: { in: userIds } },
      select: { id: true },
    })
    const pcListings = await db.pcListing.findMany({
      where: { authorId: { in: userIds } },
      select: { id: true },
    })
    const subjectIds = [...listings, ...pcListings].map((row) => row.id)
    await db.notificationEvent.deleteMany({
      where: {
        OR: [
          { actorId: { in: userIds } },
          { id: { in: actorlessEventIds } },
          { subjectId: { in: [...subjectIds, ...userIds] } },
        ],
      },
    })
    await db.notificationSubjectFanout.deleteMany({
      where: { OR: [{ subjectId: { in: subjectIds } }, { subjectId: { startsWith: prefix } }] },
    })
    await db.listing.deleteMany({ where: { id: { in: listings.map((row) => row.id) } } })
    await db.pcListing.deleteMany({ where: { id: { in: pcListings.map((row) => row.id) } } })
    await db.user.deleteMany({ where: { id: { in: userIds } } })
    await db.game.deleteMany({ where: { system: { name: { startsWith: prefix } } } })
    await db.system.deleteMany({ where: { name: { startsWith: prefix } } })
    await db.device.deleteMany({ where: { brand: { name: { startsWith: prefix } } } })
    await db.soC.deleteMany({ where: { name: { startsWith: prefix } } })
    if (currentCatalog) await db.cpu.delete({ where: { id: currentCatalog.cpu.id } })
    await db.deviceBrand.deleteMany({ where: { name: { startsWith: prefix } } })
    await db.emulator.deleteMany({ where: { name: { startsWith: prefix } } })
    await db.performanceScale.deleteMany({ where: { label: prefix } })
    await db.$disconnect()
  })
}
