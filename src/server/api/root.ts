import { clientUsageRouter } from '@/features/api-access/client-usage/server/client-usage.router'
import { bookmarksRouter } from '@/features/bookmarks/server/bookmarks.router'
import { driverVersionsRouter } from '@/features/custom-fields/driver/server/driver.router'
import { customFieldConfigRouter } from '@/features/emulators/custom-field-config/server/config.router'
import { customFieldDefinitionRouter } from '@/features/emulators/custom-field-definitions/server/definition.router'
import { customFieldTemplateRouter } from '@/features/emulators/custom-field-templates/server/template.router'
import { cpuRouter } from '@/features/hardware/cpu/server/cpu.router'
import { gpuRouter } from '@/features/hardware/gpu/server/gpu.router'
import { createReportBrowseRouter } from '@/features/reports/browse/server/report-browse.router'
import { followedGamesRouter } from '@/features/reports/followed-games/server/followed-games.router'
import { createGameReportsRouter } from '@/features/reports/game-reports/server/game-reports.router'
import { hardwareResultsRouter } from '@/features/reports/hardware-results/server/hardware-results.router'
import { reportHistoryRouter } from '@/features/reports/history/server/history.router'
import { createReportMuteRouter } from '@/features/reports/mute/server/report-mute.router'
import { reportRatingsRouter } from '@/features/reports/ratings/server/report-ratings.router'
import { userFlagsRouter } from '@/features/users/flag/server/user-flag.router'
import { createUsersRouter } from '@/features/users/server/user.router'
import {
  gameAnswers,
  gameReportFacets,
  reportBrowsing,
  reportMutes,
} from '@/server/api/reports-composition'
import { createTRPCRouter } from '@/server/api/trpc'
import { createUserService } from '@/server/api/users-composition'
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
import { reportsRouter } from './routers/reports'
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
  reportBrowse: createReportBrowseRouter(reportBrowsing),
  reports: reportsRouter,
  reportHistory: reportHistoryRouter,
  reportMute: createReportMuteRouter(reportMutes),
  reportRatings: reportRatingsRouter,
  hardwareResults: hardwareResultsRouter,
  gameReports: createGameReportsRouter(gameReportFacets, gameAnswers),
  account: accountRouter,
  activity: activityRouter,
  listings: listingsRouter,
  pcListings: pcListingsRouter,
  pcListingReports: pcListingReportsRouter,
  apiKeys: apiKeysRouter,
  apiClientUsage: clientUsageRouter,
  devices: devicesRouter,
  cpus: cpuRouter,
  gpus: gpuRouter,
  deviceBrands: deviceBrandsRouter,
  driverVersions: driverVersionsRouter,
  socs: socsRouter,
  games: gamesRouter,
  systems: systemsRouter,
  emulators: emulatorsRouter,
  userFlags: userFlagsRouter,
  users: createUsersRouter(createUserService),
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
  followedGames: followedGamesRouter,
  gameFollows: gameFollowsRouter,
})

export type AppRouter = typeof appRouter
