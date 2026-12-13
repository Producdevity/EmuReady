import { AccountDeletionRepository } from '@/features/accounts/server/account-deletion.repository'
import { AccountDeletionService } from '@/features/accounts/server/account-deletion.service'
import { bookmarksRouter } from '@/features/bookmarks/server/bookmarks.router'
import { driverVersionsRouter } from '@/features/custom-fields/driver/server/driver.router'
import { customFieldConfigRouter } from '@/features/emulators/custom-field-config/server/config.router'
import { customFieldDefinitionRouter } from '@/features/emulators/custom-field-definitions/server/definition.router'
import { customFieldTemplateRouter } from '@/features/emulators/custom-field-templates/server/template.router'
import { cpuRouter } from '@/features/hardware/cpu/server/cpu.router'
import { gpuRouter } from '@/features/hardware/gpu/server/gpu.router'
import { gameReportsRouter } from '@/features/reports/game-reports/server/game-reports.router'
import { reportHistoryRouter } from '@/features/reports/history/server/history.router'
import { UserRepository } from '@/features/users/server/user.repository'
import { createUsersRouter } from '@/features/users/server/user.router'
import { UserService } from '@/features/users/server/user.service'
import { createTRPCRouter } from '@/server/api/trpc'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { accountRouter } from './routers/account'
import { activityRouter } from './routers/admin/activity'
import { adminEntitlementsRouter } from './routers/admin/entitlements'
import { adminReleasesRouter } from './routers/admin/releases'
import { titleIdToolsRouter } from './routers/admin/titleIdTools'
import { apiKeysRouter } from './routers/apiKeys'
import { auditLogsRouter } from './routers/auditLogs'
import { badgesRouter } from './routers/badges'
import { customFieldCategoryRouter } from './routers/customFieldCategories'
import { deviceBrandsRouter } from './routers/deviceBrands'
import { devicesRouter } from './routers/devices'
import { emulatorsRouter } from './routers/emulators'
import { entitlementsRouter } from './routers/entitlements'
import { gameFollowsRouter } from './routers/gameFollows'
import { gamesRouter } from './routers/games'
import { igdbRouter } from './routers/igdb'
import { listingReportsRouter } from './routers/listingReports'
import { listingsRouter } from './routers/listings'
import { mobileRouter } from './routers/mobile'
import { notificationsRouter } from './routers/notifications'
import { pcListingReportsRouter } from './routers/pcListingReports'
import { pcListingsRouter } from './routers/pcListings'
import { performanceScalesRouter } from './routers/performanceScales'
import { permissionLogsRouter } from './routers/permissionLogs'
import { permissionsRouter } from './routers/permissions'
import { rawgRouter } from './routers/rawg'
import { releasesRouter } from './routers/releases'
import { socialRouter } from './routers/social'
import { socsRouter } from './routers/socs'
import { systemsRouter } from './routers/systems'
import { tgdbRouter } from './routers/tgdb'
import { trustRouter } from './routers/trust'
import { userBansRouter } from './routers/userBans'
import { userPreferencesRouter } from './routers/userPreferences'
import { verifiedDevelopersRouter } from './routers/verifiedDevelopers'
import { voteInvestigationRouter } from './routers/voteInvestigation'

export const appRouter = createTRPCRouter({
  reportHistory: reportHistoryRouter,
  gameReports: gameReportsRouter,
  account: accountRouter,
  activity: activityRouter,
  listings: listingsRouter,
  pcListings: pcListingsRouter,
  pcListingReports: pcListingReportsRouter,
  apiKeys: apiKeysRouter,
  devices: devicesRouter,
  cpus: cpuRouter,
  gpus: gpuRouter,
  deviceBrands: deviceBrandsRouter,
  driverVersions: driverVersionsRouter,
  socs: socsRouter,
  games: gamesRouter,
  systems: systemsRouter,
  emulators: emulatorsRouter,
  users: createUsersRouter(
    (prisma) =>
      new UserService(
        new UserRepository(prisma),
        (userId) =>
          new AccountDeletionService(new AccountDeletionRepository(prisma)).deleteAccount(userId),
        new UserBlockRepository(prisma),
      ),
  ),
  userPreferences: userPreferencesRouter,
  userBans: userBansRouter,
  badges: badgesRouter,
  notifications: notificationsRouter,
  customFieldCategories: customFieldCategoryRouter,
  customFieldDefinitions: customFieldDefinitionRouter,
  customFieldConfigs: customFieldConfigRouter,
  customFieldTemplates: customFieldTemplateRouter,
  performanceScales: performanceScalesRouter,
  permissions: permissionsRouter,
  permissionLogs: permissionLogsRouter,
  auditLogs: auditLogsRouter,
  trust: trustRouter,
  rawg: rawgRouter,
  tgdb: tgdbRouter,
  igdb: igdbRouter,
  mobile: mobileRouter,
  verifiedDevelopers: verifiedDevelopersRouter,
  listingReports: listingReportsRouter,
  titleIdTools: titleIdToolsRouter,
  releases: releasesRouter,
  entitlements: entitlementsRouter,
  adminReleases: adminReleasesRouter,
  adminEntitlements: adminEntitlementsRouter,
  voteInvestigation: voteInvestigationRouter,
  social: socialRouter,
  bookmarks: bookmarksRouter,
  gameFollows: gameFollowsRouter,
})

export type AppRouter = typeof appRouter
