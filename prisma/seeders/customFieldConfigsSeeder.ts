import { type PrismaClient } from '@orm/client'
import { droiddeckCustomFieldConfig } from './custom-fields/droiddeck'
import { hakuxCustomFieldConfig } from './custom-fields/hakux'
import { syncCustomFieldConfigs, type EmulatorCustomFieldConfig } from './custom-fields/sync'
import {
  buildCustomFieldConfig,
  XENDROID_UPSTREAM_SNAPSHOTS,
} from './custom-fields/xendroid/definitions'

export const CUSTOM_FIELD_CONFIGS: EmulatorCustomFieldConfig[] = [
  { emulator: 'DroidDeck', config: droiddeckCustomFieldConfig },
  { emulator: 'hakuX', config: hakuxCustomFieldConfig },
  ...XENDROID_UPSTREAM_SNAPSHOTS.map((snapshot) => ({
    emulator: snapshot.emulator,
    config: buildCustomFieldConfig(snapshot),
  })),
]

export default function customFieldConfigsSeeder(
  prisma: PrismaClient,
  options: { dryRun?: boolean } = {},
) {
  return syncCustomFieldConfigs(prisma, CUSTOM_FIELD_CONFIGS, options)
}
