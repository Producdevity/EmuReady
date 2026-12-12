import { buildCustomFieldConfig, XENDROID_UPSTREAM_SNAPSHOTS } from './definitions'
import { type EmulatorCustomFieldConfig } from '../../sync'

export const customFieldConfigs: EmulatorCustomFieldConfig[] = XENDROID_UPSTREAM_SNAPSHOTS.map(
  (snapshot) => ({ emulator: snapshot.emulator, config: buildCustomFieldConfig(snapshot) }),
)
