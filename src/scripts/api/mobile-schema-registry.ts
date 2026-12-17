import { z } from 'zod'
import * as driverVersionSchemas from '@/features/custom-fields/driver/shared/driver-version.schemas'
import * as cpuSchemas from '@/features/hardware/cpu/shared/cpu.schemas'
import * as gpuSchemas from '@/features/hardware/gpu/shared/gpu.schemas'
import * as notificationsSchemas from '@/features/notifications/shared/notifications.schemas'
import * as reportApprovalSchemas from '@/features/reports/approval/shared/report-approval.schemas'
import * as reportReviewSchemas from '@/features/reports/approval/shared/report-review.schemas'
import * as reportCommentSchemas from '@/features/reports/comments/shared/report-comment.schemas'
import * as reportConfigSchemas from '@/features/reports/config/shared/report-config.schemas'
import * as developerVerificationSchemas from '@/features/reports/developer-verification/shared/developer-verification.schemas'
import * as reportFlagSchemas from '@/features/reports/flag/shared/report-flag.schemas'
import * as gameReportsSchemas from '@/features/reports/game-reports/shared/game-reports.schemas'
import * as pcReportsSchemas from '@/features/reports/list/shared/pc-reports.schemas'
import * as reportListSchemas from '@/features/reports/list/shared/report-list.schemas'
import * as reportSchemas from '@/features/reports/shared/report.schemas'
import * as reportVoteSchemas from '@/features/reports/votes/shared/report-vote.schemas'
import * as userBlockOutputSchemas from '@/features/user-blocks/shared/user-block-output.schemas'
import * as userOutputSchemas from '@/features/users/shared/user-output.schemas'
import * as userSchemas from '@/features/users/shared/user.schemas'
import * as commonSchemas from '@/schemas/common'
import * as customFieldDefinitionSchemas from '@/schemas/customFieldDefinition'
import * as deviceSchemas from '@/schemas/device'
import * as deviceBrandSchemas from '@/schemas/deviceBrand'
import * as emulatorSchemas from '@/schemas/emulator'
import * as gameLookupSchemas from '@/schemas/gameLookup'
import * as igdbSchemas from '@/schemas/igdb'
import * as listingSchemas from '@/schemas/listing'
import * as mobileSchemas from '@/schemas/mobile'
import * as mobileAuthSchemas from '@/schemas/mobileAuth'
import * as notificationSchemas from '@/schemas/notification'
import * as pcListingSchemas from '@/schemas/pcListing'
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

const schemaModules: Record<string, unknown>[] = [
  driverVersionSchemas,
  cpuSchemas,
  gpuSchemas,
  notificationsSchemas,
  reportApprovalSchemas,
  reportReviewSchemas,
  reportCommentSchemas,
  reportConfigSchemas,
  developerVerificationSchemas,
  reportFlagSchemas,
  gameReportsSchemas,
  pcReportsSchemas,
  reportListSchemas,
  reportSchemas,
  reportVoteSchemas,
  userBlockOutputSchemas,
  userOutputSchemas,
  userSchemas,
  commonSchemas,
  customFieldDefinitionSchemas,
  deviceSchemas,
  deviceBrandSchemas,
  emulatorSchemas,
  gameLookupSchemas,
  igdbSchemas,
  listingSchemas,
  mobileSchemas,
  mobileAuthSchemas,
  notificationSchemas,
  pcListingSchemas,
  performanceScaleSchemas,
  rawgSchemas,
  socSchemas,
  socialSchemas,
  systemSchemas,
  tgdbSchemas,
  trustSchemas,
  userPreferencesSchemas,
  verifiedDeveloperSchemas,
  voteInvestigationSchemas,
]

export function getMobileApiSchema(schemaName: string): z.ZodType | null {
  for (const schemaModule of schemaModules) {
    const schema = schemaModule[schemaName]
    if (schema instanceof z.ZodType) return schema
  }

  return null
}
