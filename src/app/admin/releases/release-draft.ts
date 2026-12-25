import { type SelectChoice } from '@/components/ui'

export type ReleaseChannel = 'stable' | 'beta'

export const CHANNEL_OPTIONS: SelectChoice<ReleaseChannel>[] = [
  { value: 'stable', label: 'Stable' },
  { value: 'beta', label: 'Beta' },
]

const MAX_BUILD = 2_147_483_647

export interface ReleaseDraft {
  channel: ReleaseChannel
  versionName: string
  versionCode: string
  notes: string
  /** Whether `latest.json` points to the release at once. */
  isOffered: boolean
  file: File | null
}

export const EMPTY_RELEASE: ReleaseDraft = {
  channel: 'stable',
  versionName: '',
  versionCode: '',
  notes: '',
  isOffered: true,
  file: null,
}

export type ReleaseErrors = Partial<Record<'versionName' | 'versionCode' | 'file', string>>

export function getReleaseErrors(draft: ReleaseDraft): ReleaseErrors {
  const build = Number(draft.versionCode)
  const errors: ReleaseErrors = {}
  if (!draft.versionName.trim()) errors.versionName = 'Enter a version.'
  if (!Number.isInteger(build) || build < 1 || build > MAX_BUILD) {
    errors.versionCode = 'Enter a whole number above 0.'
  }
  if (!draft.file) errors.file = 'Choose an APK file.'
  return errors
}
