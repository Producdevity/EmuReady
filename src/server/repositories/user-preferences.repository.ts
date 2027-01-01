import { ResourceError } from '@/lib/errors'
import { sanitizeBio } from '@/utils/sanitization'
import { type Prisma, type PrismaClient } from '@orm/client'
import { BaseRepository } from './base.repository'
import type { AddDevicePreferences, UpdateUserPreferencesSchema } from '@/schemas/userPreferences'
import type { z } from 'zod'

type UpdatePreferencesInput = z.infer<typeof UpdateUserPreferencesSchema>

const SETTINGS_FIELDS = {
  defaultToUserDevices: true,
  defaultToUserSocs: true,
  showNsfw: true,
  profilePublic: true,
  showActivityInFeed: true,
  showVotingActivity: true,
  allowFollows: true,
  allowFriendRequests: true,
  followersVisible: true,
  followingVisible: true,
  bookmarksVisible: true,
  followedGamesVisible: true,
} satisfies Prisma.UserSettingsSelect

const DEVICES_BY_NAME = [
  { device: { brand: { name: 'asc' } } },
  { device: { modelName: 'asc' } },
] satisfies Prisma.UserDevicePreferenceOrderByWithRelationInput[]

export class UserPreferencesRepository extends BaseRepository {
  constructor(protected override readonly prisma: PrismaClient) {
    super(prisma)
  }

  static readonly selects = {
    preferences: {
      id: true,
      bio: true,
      settings: {
        select: SETTINGS_FIELDS,
      },
      devicePreferences: {
        orderBy: DEVICES_BY_NAME,
        select: {
          id: true,
          deviceId: true,
          device: {
            select: {
              id: true,
              modelName: true,
              brand: { select: { id: true, name: true } },
              soc: { select: { id: true, name: true, manufacturer: true } },
            },
          },
        },
      },
      socPreferences: {
        select: {
          id: true,
          socId: true,
          soc: { select: { id: true, name: true, manufacturer: true } },
        },
      },
    } satisfies Prisma.UserSelect,

    preferencesBasic: {
      id: true,
      bio: true,
      settings: {
        select: SETTINGS_FIELDS,
      },
    } satisfies Prisma.UserSelect,
  } as const

  static readonly includes = {
    deviceWithRelations: {
      device: { include: { brand: true, soc: true } },
    } satisfies Prisma.UserDevicePreferenceInclude,

    socWithRelations: {
      soc: true,
    } satisfies Prisma.UserSocPreferenceInclude,
  } as const

  async get(userId: string) {
    return this.handleDatabaseOperation(async () => {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: UserPreferencesRepository.selects.preferences,
      })

      if (!user) throw ResourceError.user.notFound()

      return {
        id: user.id,
        bio: user.bio,
        ...this.flattenSettings(user.settings),
        devicePreferences: user.devicePreferences,
        socPreferences: user.socPreferences,
      }
    }, 'UserPreferences')
  }

  async update(userId: string, input: UpdatePreferencesInput) {
    return this.handleDatabaseOperation(async () => {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true },
      })

      if (!user) throw ResourceError.user.notFound()

      const settingsData: Record<string, boolean> = {}
      if (input.defaultToUserDevices !== undefined) {
        settingsData.defaultToUserDevices = input.defaultToUserDevices
      }
      if (input.defaultToUserSocs !== undefined) {
        settingsData.defaultToUserSocs = input.defaultToUserSocs
      }
      if (input.showNsfw !== undefined) {
        settingsData.showNsfw = input.showNsfw
      }
      if (input.profilePublic !== undefined) {
        settingsData.profilePublic = input.profilePublic
      }
      if (input.showActivityInFeed !== undefined) {
        settingsData.showActivityInFeed = input.showActivityInFeed
      }
      if (input.showVotingActivity !== undefined) {
        settingsData.showVotingActivity = input.showVotingActivity
      }
      if (input.allowFollows !== undefined) {
        settingsData.allowFollows = input.allowFollows
      }
      if (input.allowFriendRequests !== undefined) {
        settingsData.allowFriendRequests = input.allowFriendRequests
      }
      if (input.followersVisible !== undefined) {
        settingsData.followersVisible = input.followersVisible
      }
      if (input.followingVisible !== undefined) {
        settingsData.followingVisible = input.followingVisible
      }
      if (input.bookmarksVisible !== undefined) {
        settingsData.bookmarksVisible = input.bookmarksVisible
      }
      if (input.followedGamesVisible !== undefined) {
        settingsData.followedGamesVisible = input.followedGamesVisible
      }

      return this.prisma.$transaction(async (tx) => {
        if (input.bio !== undefined) {
          await tx.user.update({
            where: { id: userId },
            data: { bio: sanitizeBio(input.bio) },
          })
        }

        if (Object.keys(settingsData).length > 0) {
          await tx.userSettings.upsert({
            where: { userId },
            create: { userId, ...settingsData },
            update: settingsData,
          })
        }

        const updated = await tx.user.findUnique({
          where: { id: userId },
          select: UserPreferencesRepository.selects.preferencesBasic,
        })

        if (!updated) throw ResourceError.user.notFound()

        return {
          id: updated.id,
          bio: updated.bio,
          ...this.flattenSettings(updated.settings),
        }
      })
    }, 'UserPreferences')
  }

  async addDevice(userId: string, deviceId: string) {
    return this.handleDatabaseOperation(async () => {
      const [user, device] = await Promise.all([
        this.prisma.user.findUnique({ where: { id: userId } }),
        this.prisma.device.findUnique({ where: { id: deviceId } }),
      ])

      if (!user) throw ResourceError.user.notFound()
      if (!device) throw ResourceError.device.notFound()

      const existing = await this.prisma.userDevicePreference.findUnique({
        where: { userId_deviceId: { userId, deviceId } },
      })

      if (existing) throw ResourceError.userDevicePreference.alreadyExists()

      return this.prisma.userDevicePreference.create({
        data: { userId, deviceId },
        include: UserPreferencesRepository.includes.deviceWithRelations,
      })
    }, 'UserDevicePreference')
  }

  /** Adds the devices that are still in the catalog. The first ones can also start the lists. */
  async addDevices(userId: string, input: AddDevicePreferences) {
    return this.handleDatabaseOperation(
      () =>
        this.prisma.$transaction(async (tx) => {
          const devices = await tx.device.findMany({
            where: { id: { in: input.deviceIds } },
            select: { id: true },
          })
          const savedCount = await tx.userDevicePreference.count({ where: { userId } })
          await tx.userDevicePreference.createMany({
            data: devices.map((device) => ({ userId, deviceId: device.id })),
            skipDuplicates: true,
          })
          if (input.startsWithDevices && savedCount === 0 && devices.length > 0) {
            await tx.userSettings.upsert({
              where: { userId },
              create: { userId, defaultToUserDevices: true },
              update: { defaultToUserDevices: true },
            })
          }
          const settings = await tx.userSettings.findUnique({
            where: { userId },
            select: { defaultToUserDevices: true },
          })
          return {
            devicePreferences: await this.listDevices(tx, userId),
            defaultToUserDevices: settings?.defaultToUserDevices ?? false,
          }
        }),
      'UserDevicePreference',
    )
  }

  async removeDevice(userId: string, deviceId: string) {
    return this.handleDatabaseOperation(async () => {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
      })

      if (!user) throw ResourceError.user.notFound()

      const preference = await this.prisma.userDevicePreference.findUnique({
        where: { userId_deviceId: { userId, deviceId } },
      })

      if (!preference) throw ResourceError.userDevicePreference.notInPreferences()

      await this.prisma.userDevicePreference.delete({
        where: { id: preference.id },
      })

      return { success: true }
    }, 'UserDevicePreference')
  }

  async bulkUpdateDevices(userId: string, requestedDeviceIds: string[]) {
    const deviceIds = [...new Set(requestedDeviceIds)]
    return this.handleDatabaseOperation(async () => {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
      })

      if (!user) throw ResourceError.user.notFound()

      if (deviceIds.length > 0) {
        const devices = await this.prisma.device.findMany({
          where: { id: { in: deviceIds } },
        })

        if (devices.length !== deviceIds.length) {
          throw ResourceError.device.notFound()
        }
      }

      return this.prisma.$transaction(async (tx) => {
        await tx.userDevicePreference.deleteMany({
          where: { userId },
        })

        if (deviceIds.length > 0) {
          await tx.userDevicePreference.createMany({
            data: deviceIds.map((deviceId) => ({ userId, deviceId })),
          })
        }

        return this.listDevices(tx, userId)
      })
    }, 'UserDevicePreference')
  }

  private listDevices(client: Prisma.TransactionClient, userId: string) {
    return client.userDevicePreference.findMany({
      where: { userId },
      orderBy: DEVICES_BY_NAME,
      include: UserPreferencesRepository.includes.deviceWithRelations,
    })
  }

  async addSoc(userId: string, socId: string) {
    return this.handleDatabaseOperation(async () => {
      const soc = await this.prisma.soC.findUnique({ where: { id: socId }, select: { id: true } })
      if (!soc) throw ResourceError.soc.notFound()

      await this.prisma.userSocPreference.createMany({
        data: [{ userId, socId }],
        skipDuplicates: true,
      })
      return this.listSocs(this.prisma, userId)
    }, 'UserSocPreference')
  }

  /** Also succeeds when the SoC was already removed elsewhere. */
  async removeSoc(userId: string, socId: string) {
    return this.handleDatabaseOperation(async () => {
      await this.prisma.userSocPreference.deleteMany({ where: { userId, socId } })
      return this.listSocs(this.prisma, userId)
    }, 'UserSocPreference')
  }

  async bulkUpdateSocs(userId: string, requestedSocIds: string[]) {
    const socIds = [...new Set(requestedSocIds)]
    return this.handleDatabaseOperation(async () => {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
      })

      if (!user) throw ResourceError.user.notFound()

      if (socIds.length > 0) {
        const socs = await this.prisma.soC.findMany({
          where: { id: { in: socIds } },
        })

        if (socs.length !== socIds.length) {
          throw ResourceError.soc.notFound()
        }
      }

      return this.prisma.$transaction(async (tx) => {
        await tx.userSocPreference.deleteMany({
          where: { userId },
        })

        if (socIds.length > 0) {
          await tx.userSocPreference.createMany({
            data: socIds.map((socId) => ({ userId, socId })),
          })
        }

        return this.listSocs(tx, userId)
      })
    }, 'UserSocPreference')
  }

  private listSocs(client: Prisma.TransactionClient, userId: string) {
    return client.userSocPreference.findMany({
      where: { userId },
      include: UserPreferencesRepository.includes.socWithRelations,
    })
  }

  defaultSettings() {
    return this.flattenSettings(null)
  }

  private flattenSettings(
    settings: {
      defaultToUserDevices: boolean
      defaultToUserSocs: boolean
      showNsfw: boolean
      profilePublic: boolean
      showActivityInFeed: boolean
      showVotingActivity: boolean
      allowFollows: boolean
      allowFriendRequests: boolean
      followersVisible: boolean
      followingVisible: boolean
      bookmarksVisible: boolean
      followedGamesVisible: boolean
    } | null,
  ) {
    return {
      defaultToUserDevices: settings?.defaultToUserDevices ?? false,
      defaultToUserSocs: settings?.defaultToUserSocs ?? false,
      showNsfw: settings?.showNsfw ?? false,
      profilePublic: settings?.profilePublic ?? true,
      showActivityInFeed: settings?.showActivityInFeed ?? true,
      showVotingActivity: settings?.showVotingActivity ?? true,
      allowFollows: settings?.allowFollows ?? true,
      allowFriendRequests: settings?.allowFriendRequests ?? true,
      followersVisible: settings?.followersVisible ?? true,
      followingVisible: settings?.followingVisible ?? true,
      bookmarksVisible: settings?.bookmarksVisible ?? false,
      followedGamesVisible: settings?.followedGamesVisible ?? true,
    }
  }
}
