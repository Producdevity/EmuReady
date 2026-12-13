import { type PrismaClient } from '@orm/client'
import { CUSTOM_FIELD_CONFIGS } from './custom-fields/emulators'
import { syncCustomFieldConfigs } from './custom-fields/sync'

export default function customFieldConfigsSeeder(
  prisma: PrismaClient,
  options: { dryRun?: boolean } = {},
) {
  return syncCustomFieldConfigs(prisma, CUSTOM_FIELD_CONFIGS, options)
}
