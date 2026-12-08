import { type Prisma } from '@orm'

export const GAME_MODERATION_SELECT = {
  id: true,
  title: true,
  systemId: true,
  status: true,
  submittedBy: true,
} satisfies Prisma.GameSelect

export type GameModerationRecord = Prisma.GameGetPayload<{
  select: typeof GAME_MODERATION_SELECT
}>

const GAME_USER_SUMMARY_SELECT = {
  select: { id: true, name: true, email: true },
} satisfies Prisma.UserDefaultArgs

export const GAME_REVIEW_RESULT_INCLUDE = {
  system: true,
  submitter: GAME_USER_SUMMARY_SELECT,
} satisfies Prisma.GameInclude

export const GAME_STATUS_OVERRIDE_INCLUDE = {
  ...GAME_REVIEW_RESULT_INCLUDE,
  approver: GAME_USER_SUMMARY_SELECT,
} satisfies Prisma.GameInclude
