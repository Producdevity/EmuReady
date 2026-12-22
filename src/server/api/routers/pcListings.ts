import { createTRPCRouter } from '@/server/api/trpc'
import { adminRouter } from './pcListings/admin'
import { coreRouter } from './pcListings/core'
import { reportCommentProcedures } from './reports/comment-procedures'

export const pcListingsRouter = createTRPCRouter({
  ...coreRouter._def.procedures,
  ...adminRouter._def.procedures,
  ...reportCommentProcedures('pc'),
})
