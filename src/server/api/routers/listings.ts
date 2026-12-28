import { createTRPCRouter } from '@/server/api/trpc'
import { adminRouter } from './listings/admin'
import { coreRouter } from './listings/core'
import { reportCommentProcedures } from './reports/comment-procedures'

export const listingsRouter = createTRPCRouter({
  ...coreRouter._def.procedures,
  ...adminRouter._def.procedures,
  ...reportCommentProcedures('handheld'),
})
