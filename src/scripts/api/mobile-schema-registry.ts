import { z } from 'zod'
import * as driverVersionSchemas from '@/features/custom-fields/driver/shared/driver-version.schemas'
import * as igdbGameSchemas from '@/features/games/catalog/shared/igdb-game.schemas'
import * as titleMatchSchemas from '@/features/games/title-match/shared/title-match.schemas'
import * as githubReleaseSchemas from '@/features/github-releases/shared/github-release.schemas'
import * as cpuSchemas from '@/features/hardware/cpu/shared/cpu.schemas'
import * as deviceRecognitionSchemas from '@/features/hardware/device/recognition/shared/device-recognition.schemas'
import * as gpuSchemas from '@/features/hardware/gpu/shared/gpu.schemas'
import * as notificationsSchemas from '@/features/notifications/shared/notifications.schemas'
import * as reportApprovalSchemas from '@/features/reports/approval/shared/report-approval.schemas'
import * as reportReviewSchemas from '@/features/reports/approval/shared/report-review.schemas'
import * as reportCommentSchemas from '@/features/reports/comments/shared/report-comment.schemas'
import * as reportConfigSchemas from '@/features/reports/config/shared/report-config.schemas'
import * as reportCreateSchemas from '@/features/reports/create/shared/report-create.schemas'
import * as developerVerificationSchemas from '@/features/reports/developer-verification/shared/developer-verification.schemas'
import * as reportFlagSchemas from '@/features/reports/flag/shared/report-flag.schemas'
import * as gameReportsSchemas from '@/features/reports/game-reports/shared/game-reports.schemas'
import * as browseGamesSchemas from '@/features/reports/games/shared/browse-games.schemas'
import * as reportHistorySchemas from '@/features/reports/history/shared/history.schemas'
import * as mobileReportQuerySchemas from '@/features/reports/list/shared/mobile-report-query.schemas'
import * as reportFilterCountsSchemas from '@/features/reports/list/shared/report-filter-counts.schemas'
import * as reportListSchemas from '@/features/reports/list/shared/report-list.schemas'
import * as reportSchemas from '@/features/reports/shared/report.schemas'
import * as reportVerdictSchemas from '@/features/reports/verdicts/shared/report-verdict.schemas'
import * as reportVoteSchemas from '@/features/reports/votes/shared/report-vote.schemas'
import * as privacySchemas from '@/features/social/shared/privacy.schemas'
import * as mobileSocialSchemas from '@/features/social/shared/social.schemas'
import * as userBlockOutputSchemas from '@/features/user-blocks/shared/user-block-output.schemas'
import * as userFlagSchemas from '@/features/users/flag/shared/user-flag.schemas'
import * as userOutputSchemas from '@/features/users/shared/user-output.schemas'
import * as userSchemas from '@/features/users/shared/user.schemas'
import * as commonSchemas from '@/schemas/common'
import * as customFieldDefinitionSchemas from '@/schemas/customFieldDefinition'
import * as deviceSchemas from '@/schemas/device'
import * as deviceBrandSchemas from '@/schemas/deviceBrand'
import * as emulatorSchemas from '@/schemas/emulator'
import * as gameLookupSchemas from '@/schemas/gameLookup'
import * as igdbSchemas from '@/schemas/igdb'
import * as mobileSchemas from '@/schemas/mobile'
import * as mobileAuthSchemas from '@/schemas/mobileAuth'
import * as notificationSchemas from '@/schemas/notification'
import * as performanceScaleSchemas from '@/schemas/performanceScale'
import * as rawgSchemas from '@/schemas/rawg'
import * as socSchemas from '@/schemas/soc'
import * as socialSchemas from '@/schemas/social'
import * as systemSchemas from '@/schemas/system'
import * as tgdbSchemas from '@/schemas/tgdb'
import * as trustSchemas from '@/schemas/trust'
import * as userPreferencesSchemas from '@/schemas/userPreferences'
import * as verifiedDeveloperSchemas from '@/schemas/verifiedDeveloper'
import * as voteInvestigationSchemas from '@/schemas/voteInvestigation'

const schemaModules: Record<string, Record<string, unknown>> = {
  '@/features/custom-fields/driver/shared/driver-version.schemas': driverVersionSchemas,
  '@/features/github-releases/shared/github-release.schemas': githubReleaseSchemas,
  '@/features/reports/games/shared/browse-games.schemas': browseGamesSchemas,
  '@/features/games/catalog/shared/igdb-game.schemas': igdbGameSchemas,
  '@/features/games/title-match/shared/title-match.schemas': titleMatchSchemas,
  '@/features/hardware/cpu/shared/cpu.schemas': cpuSchemas,
  '@/features/hardware/device/recognition/shared/device-recognition.schemas':
    deviceRecognitionSchemas,
  '@/features/hardware/gpu/shared/gpu.schemas': gpuSchemas,
  '@/features/notifications/shared/notifications.schemas': notificationsSchemas,
  '@/features/reports/approval/shared/report-approval.schemas': reportApprovalSchemas,
  '@/features/reports/approval/shared/report-review.schemas': reportReviewSchemas,
  '@/features/reports/comments/shared/report-comment.schemas': reportCommentSchemas,
  '@/features/reports/config/shared/report-config.schemas': reportConfigSchemas,
  '@/features/reports/create/shared/report-create.schemas': reportCreateSchemas,
  '@/features/reports/developer-verification/shared/developer-verification.schemas':
    developerVerificationSchemas,
  '@/features/reports/flag/shared/report-flag.schemas': reportFlagSchemas,
  '@/features/reports/game-reports/shared/game-reports.schemas': gameReportsSchemas,
  '@/features/reports/history/shared/history.schemas': reportHistorySchemas,
  '@/features/reports/list/shared/mobile-report-query.schemas': mobileReportQuerySchemas,
  '@/features/reports/list/shared/report-filter-counts.schemas': reportFilterCountsSchemas,
  '@/features/reports/list/shared/report-list.schemas': reportListSchemas,
  '@/features/reports/shared/report.schemas': reportSchemas,
  '@/features/reports/verdicts/shared/report-verdict.schemas': reportVerdictSchemas,
  '@/features/reports/votes/shared/report-vote.schemas': reportVoteSchemas,
  '@/features/social/shared/privacy.schemas': privacySchemas,
  '@/features/social/shared/social.schemas': mobileSocialSchemas,
  '@/features/user-blocks/shared/user-block-output.schemas': userBlockOutputSchemas,
  '@/features/users/flag/shared/user-flag.schemas': userFlagSchemas,
  '@/features/users/shared/user-output.schemas': userOutputSchemas,
  '@/features/users/shared/user.schemas': userSchemas,
  '@/schemas/common': commonSchemas,
  '@/schemas/customFieldDefinition': customFieldDefinitionSchemas,
  '@/schemas/device': deviceSchemas,
  '@/schemas/deviceBrand': deviceBrandSchemas,
  '@/schemas/emulator': emulatorSchemas,
  '@/schemas/gameLookup': gameLookupSchemas,
  '@/schemas/igdb': igdbSchemas,
  '@/schemas/mobile': mobileSchemas,
  '@/schemas/mobileAuth': mobileAuthSchemas,
  '@/schemas/notification': notificationSchemas,
  '@/schemas/performanceScale': performanceScaleSchemas,
  '@/schemas/rawg': rawgSchemas,
  '@/schemas/soc': socSchemas,
  '@/schemas/social': socialSchemas,
  '@/schemas/system': systemSchemas,
  '@/schemas/tgdb': tgdbSchemas,
  '@/schemas/trust': trustSchemas,
  '@/schemas/userPreferences': userPreferencesSchemas,
  '@/schemas/verifiedDeveloper': verifiedDeveloperSchemas,
  '@/schemas/voteInvestigation': voteInvestigationSchemas,
}

export function getMobileApiSchema(schemaName: string, modulePath: string): z.ZodType | null {
  const schema = schemaModules[modulePath]?.[schemaName]
  return schema instanceof z.ZodType ? schema : null
}
