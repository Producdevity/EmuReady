import { afterAll, describe, expect, it } from 'vitest'
import { UserPreferencesRepository } from '@/server/repositories/user-preferences.repository'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('user-preferences')
const { db } = fixtures
const repository = new UserPreferencesRepository(db)

afterAll(fixtures.cleanup)

async function createDevice() {
  const soc = await fixtures.createSoc()
  return fixtures.createDevice({ socId: soc.id })
}

describe('reading preferences', () => {
  it('falls back to the defaults for a user without a settings row', async () => {
    const user = await fixtures.createUser()

    const preferences = await repository.get(user.id)

    expect(preferences).toEqual({
      id: user.id,
      bio: null,
      defaultToUserDevices: false,
      defaultToUserSocs: false,
      showNsfw: false,
      profilePublic: true,
      showActivityInFeed: true,
      showVotingActivity: true,
      allowFollows: true,
      allowFriendRequests: true,
      followersVisible: true,
      followingVisible: true,
      bookmarksVisible: false,
      followedGamesVisible: true,
      devicePreferences: [],
      socPreferences: [],
    })
  })

  it('merges stored settings with the devices and SoCs the user prefers', async () => {
    const user = await fixtures.createUser({
      settings: { showNsfw: true, followersVisible: false, bookmarksVisible: true },
    })
    const device = await createDevice()
    const soc = await fixtures.createSoc()
    await repository.addDevice(user.id, device.id)
    await repository.bulkUpdateSocs(user.id, [soc.id])

    const preferences = await repository.get(user.id)

    expect(preferences).toMatchObject({
      showNsfw: true,
      followersVisible: false,
      bookmarksVisible: true,
      followingVisible: true,
    })
    expect(preferences.devicePreferences.map((entry) => entry.deviceId)).toEqual([device.id])
    expect(preferences.devicePreferences[0]?.device.soc?.id).toBe(device.socId)
    expect(preferences.socPreferences.map((entry) => entry.socId)).toEqual([soc.id])
  })

  it('reports a missing user', async () => {
    await expect(repository.get(crypto.randomUUID())).rejects.toMatchObject({ kind: 'NOT_FOUND' })
  })
})

describe('updating preferences', () => {
  it('creates the settings row on the first change and keeps unrelated settings on later ones', async () => {
    const user = await fixtures.createUser()

    const first = await repository.update(user.id, { showNsfw: true, allowFollows: false })
    const second = await repository.update(user.id, { profilePublic: false })

    expect(first).toMatchObject({ showNsfw: true, allowFollows: false, profilePublic: true })
    expect(second).toMatchObject({ showNsfw: true, allowFollows: false, profilePublic: false })
    expect(await db.userSettings.count({ where: { userId: user.id } })).toBe(1)
  })

  it('stores every settings field it is given', async () => {
    const user = await fixtures.createUser()
    const input = {
      defaultToUserDevices: true,
      defaultToUserSocs: true,
      showNsfw: true,
      profilePublic: false,
      showActivityInFeed: false,
      showVotingActivity: false,
      allowFollows: false,
      allowFriendRequests: false,
      followersVisible: false,
      followingVisible: false,
      bookmarksVisible: true,
      followedGamesVisible: false,
    }

    await repository.update(user.id, input)

    expect(await db.userSettings.findUniqueOrThrow({ where: { userId: user.id } })).toMatchObject(
      input,
    )
  })

  it('stores the bio with markup and script schemes removed, without creating settings', async () => {
    const user = await fixtures.createUser()

    const result = await repository.update(user.id, {
      bio: '  <b>Hello</b> javascript:alert(1) data:text  ',
    })

    expect(result.bio).toBe('Hello alert(1) text')
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).bio).toBe(
      'Hello alert(1) text',
    )
    expect(await db.userSettings.count({ where: { userId: user.id } })).toBe(0)
  })

  it('leaves the bio alone when only settings change', async () => {
    const user = await fixtures.createUser()
    await repository.update(user.id, { bio: 'Keep me' })

    const result = await repository.update(user.id, { showNsfw: true })

    expect(result.bio).toBe('Keep me')
  })

  it('reports a missing user', async () => {
    await expect(repository.update(crypto.randomUUID(), { showNsfw: true })).rejects.toMatchObject({
      kind: 'NOT_FOUND',
    })
  })
})

describe('device preferences', () => {
  it('adds a device once and rejects adding it again', async () => {
    const user = await fixtures.createUser()
    const device = await createDevice()

    const added = await repository.addDevice(user.id, device.id)

    expect(added.device.id).toBe(device.id)
    expect(added.device.brand.id).toBe(device.brandId)
    await expect(repository.addDevice(user.id, device.id)).rejects.toMatchObject({
      kind: 'CONFLICT',
    })
    expect(await db.userDevicePreference.count({ where: { userId: user.id } })).toBe(1)
  })

  it('rejects an unknown user or device', async () => {
    const user = await fixtures.createUser()
    const device = await createDevice()

    await expect(repository.addDevice(crypto.randomUUID(), device.id)).rejects.toMatchObject({
      kind: 'NOT_FOUND',
      message: 'User not found',
    })
    await expect(repository.addDevice(user.id, crypto.randomUUID())).rejects.toMatchObject({
      kind: 'NOT_FOUND',
      message: 'Device not found',
    })
  })

  it('removes only the given device and rejects one that was never added', async () => {
    const user = await fixtures.createUser()
    const kept = await createDevice()
    const removed = await createDevice()
    const never = await createDevice()
    await repository.bulkUpdateDevices(user.id, [kept.id, removed.id])

    const result = await repository.removeDevice(user.id, removed.id)

    expect(result).toEqual({ success: true })
    const remaining = await db.userDevicePreference.findMany({ where: { userId: user.id } })
    expect(remaining.map((entry) => entry.deviceId)).toEqual([kept.id])
    await expect(repository.removeDevice(user.id, never.id)).rejects.toMatchObject({
      kind: 'NOT_FOUND',
    })
    await expect(repository.removeDevice(crypto.randomUUID(), kept.id)).rejects.toMatchObject({
      kind: 'NOT_FOUND',
      message: 'User not found',
    })
  })

  it('adds devices to the list without removing, repeating or refusing any', async () => {
    const user = await fixtures.createUser()
    const saved = await createDevice()
    const added = await createDevice()
    await repository.addDevice(user.id, saved.id)

    const result = await repository.addDevices(user.id, {
      deviceIds: [saved.id, added.id, crypto.randomUUID()],
      startsWithDevices: true,
    })

    expect(result.devicePreferences.map((entry) => entry.deviceId).sort()).toEqual(
      [saved.id, added.id].sort(),
    )
    expect(result.defaultToUserDevices).toBe(false)
  })

  it('starts the lists with the first devices only when asked to', async () => {
    const device = await createDevice()
    const [starting, other] = [await fixtures.createUser(), await fixtures.createUser()]
    const input = { deviceIds: [device.id], startsWithDevices: true }

    expect(await repository.addDevices(starting.id, input)).toMatchObject({
      defaultToUserDevices: true,
    })
    expect((await repository.get(starting.id)).defaultToUserDevices).toBe(true)
    expect(
      await repository.addDevices(other.id, { ...input, startsWithDevices: false }),
    ).toMatchObject({ defaultToUserDevices: false })
  })

  it('returns the devices by brand and model', async () => {
    const user = await fixtures.createUser()
    const devices = [await createDevice(), await createDevice(), await createDevice()]
    for (const device of devices.toReversed()) await repository.addDevice(user.id, device.id)

    const names = (await repository.get(user.id)).devicePreferences.map(
      ({ device }) => `${device.brand.name} ${device.modelName}`,
    )

    expect(names).toEqual(names.toSorted())
  })

  it('replaces the whole list and only for the given user', async () => {
    const user = await fixtures.createUser()
    const other = await fixtures.createUser()
    const a = await createDevice()
    const b = await createDevice()
    const c = await createDevice()
    await repository.bulkUpdateDevices(other.id, [a.id])
    await repository.bulkUpdateDevices(user.id, [a.id, b.id])

    const replaced = await repository.bulkUpdateDevices(user.id, [c.id, b.id])

    expect(replaced.map((entry) => entry.deviceId).sort()).toEqual([b.id, c.id].sort())
    expect(replaced[0]?.device.brand.name).toBeTruthy()
    const otherRows = await db.userDevicePreference.findMany({ where: { userId: other.id } })
    expect(otherRows.map((entry) => entry.deviceId)).toEqual([a.id])
  })

  it('clears the list with an empty selection', async () => {
    const user = await fixtures.createUser()
    const device = await createDevice()
    await repository.addDevice(user.id, device.id)

    expect(await repository.bulkUpdateDevices(user.id, [])).toEqual([])
    expect(await db.userDevicePreference.count({ where: { userId: user.id } })).toBe(0)
  })

  it('treats a repeated device id as one device', async () => {
    const user = await fixtures.createUser()
    const device = await createDevice()

    const result = await repository.bulkUpdateDevices(user.id, [device.id, device.id])

    expect(result.map((entry) => entry.deviceId)).toEqual([device.id])
  })

  it('keeps the current list when any requested device does not exist', async () => {
    const user = await fixtures.createUser()
    const device = await createDevice()
    await repository.addDevice(user.id, device.id)

    await expect(
      repository.bulkUpdateDevices(user.id, [device.id, crypto.randomUUID()]),
    ).rejects.toMatchObject({ kind: 'NOT_FOUND', message: 'Device not found' })
    await expect(repository.bulkUpdateDevices(crypto.randomUUID(), [])).rejects.toMatchObject({
      kind: 'NOT_FOUND',
      message: 'User not found',
    })

    const rows = await db.userDevicePreference.findMany({ where: { userId: user.id } })
    expect(rows.map((entry) => entry.deviceId)).toEqual([device.id])
  })
})

describe('SoC preferences', () => {
  it('adds one SoC without removing or repeating any', async () => {
    const user = await fixtures.createUser()
    const saved = await fixtures.createSoc()
    const added = await fixtures.createSoc()
    await repository.bulkUpdateSocs(user.id, [saved.id])

    await repository.addSoc(user.id, added.id)
    const result = await repository.addSoc(user.id, added.id)

    expect(result.map((entry) => entry.soc.id).sort()).toEqual([saved.id, added.id].sort())
    await expect(repository.addSoc(user.id, crypto.randomUUID())).rejects.toMatchObject({
      kind: 'NOT_FOUND',
      message: 'SoC not found',
    })
  })

  it('removes one SoC of the given user, also when it is already gone', async () => {
    const user = await fixtures.createUser()
    const other = await fixtures.createUser()
    const kept = await fixtures.createSoc()
    const removed = await fixtures.createSoc()
    await repository.bulkUpdateSocs(user.id, [kept.id, removed.id])
    await repository.bulkUpdateSocs(other.id, [removed.id])

    await repository.removeSoc(user.id, removed.id)
    const result = await repository.removeSoc(user.id, removed.id)

    expect(result.map((entry) => entry.socId)).toEqual([kept.id])
    expect(await db.userSocPreference.count({ where: { userId: other.id } })).toBe(1)
  })

  it('replaces the whole list with the given SoCs and returns them with details', async () => {
    const user = await fixtures.createUser()
    const first = await fixtures.createSoc()
    const second = await fixtures.createSoc()
    await repository.bulkUpdateSocs(user.id, [first.id])

    const replaced = await repository.bulkUpdateSocs(user.id, [second.id])

    expect(replaced.map((entry) => [entry.socId, entry.soc.name])).toEqual([
      [second.id, second.name],
    ])
    expect(await db.userSocPreference.count({ where: { userId: user.id } })).toBe(1)
  })

  it('clears the list with an empty selection and ignores repeated ids', async () => {
    const user = await fixtures.createUser()
    const soc = await fixtures.createSoc()

    const repeated = await repository.bulkUpdateSocs(user.id, [soc.id, soc.id])
    const cleared = await repository.bulkUpdateSocs(user.id, [])

    expect(repeated.map((entry) => entry.socId)).toEqual([soc.id])
    expect(cleared).toEqual([])
  })

  it('keeps the current list when any requested SoC or the user does not exist', async () => {
    const user = await fixtures.createUser()
    const soc = await fixtures.createSoc()
    await repository.bulkUpdateSocs(user.id, [soc.id])

    await expect(
      repository.bulkUpdateSocs(user.id, [soc.id, crypto.randomUUID()]),
    ).rejects.toMatchObject({ kind: 'NOT_FOUND', message: 'SoC not found' })
    await expect(repository.bulkUpdateSocs(crypto.randomUUID(), [])).rejects.toMatchObject({
      kind: 'NOT_FOUND',
      message: 'User not found',
    })

    const rows = await db.userSocPreference.findMany({ where: { userId: user.id } })
    expect(rows.map((entry) => entry.socId)).toEqual([soc.id])
  })
})
