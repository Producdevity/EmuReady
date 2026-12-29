import * as z from 'zod'

export const UserRecordTab = z.enum(['reports', 'votes', 'trust', 'flags', 'people', 'saved'])
export type UserRecordTab = z.output<typeof UserRecordTab>

/** Tabs in saved links to the dialog that the record page replaced. */
export const USER_RECORD_TABS_BY_OLD_NAME = new Map<string, UserRecordTab>([
  ['votes', 'votes'],
  ['trustActions', 'trust'],
  ['reports', 'flags'],
  ['social', 'people'],
  ['bookmarksFollows', 'saved'],
])
