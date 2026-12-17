import { z } from 'zod'
import * as driverVersionSchemas from '@/features/custom-fields/driver/shared/driver-version.schemas'
import * as cpuSchemas from '@/features/hardware/cpu/shared/cpu.schemas'
import * as gpuSchemas from '@/features/hardware/gpu/shared/gpu.schemas'
import * as reportCommentSchemas from '@/features/reports/comments/shared/report-comment.schemas'
import * as gameReportsSchemas from '@/features/reports/game-reports/shared/game-reports.schemas'
import * as pcReportsSchemas from '@/features/reports/pc-reports/shared/pc-reports.schemas'
import * as reportSchemas from '@/features/reports/shared/report.schemas'
import * as reportVoteSchemas from '@/features/reports/votes/shared/report-vote.schemas'
import * as commonSchemas from '@/schemas/common'
import * as mobileSchemas from '@/schemas/mobile'
import * as mobileAuthSchemas from '@/schemas/mobileAuth'
import * as paginationSchemas from '@/schemas/pagination'
import * as pcListingSchemas from '@/schemas/pcListing'

const schemaModules: Record<string, unknown>[] = [
  commonSchemas,
  cpuSchemas,
  driverVersionSchemas,
  gameReportsSchemas,
  gpuSchemas,
  mobileSchemas,
  mobileAuthSchemas,
  paginationSchemas,
  pcListingSchemas,
  pcReportsSchemas,
  reportCommentSchemas,
  reportSchemas,
  reportVoteSchemas,
]

export function getMobileApiSchema(schemaName: string): z.ZodType | null {
  for (const schemaModule of schemaModules) {
    const schema = schemaModule[schemaName]
    if (schema instanceof z.ZodType) return schema
  }

  return null
}
