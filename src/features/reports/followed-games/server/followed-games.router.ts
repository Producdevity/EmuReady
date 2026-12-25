import {
  FollowedGamesNewsSchema,
  GetFollowedGamesNewsSchema,
} from '@/features/reports/followed-games/shared/followed-games.schemas'
import { createTRPCRouter, protectedProcedure } from '@/server/api/trpc'
import { createFollowedGamesService } from './followed-games.service'

export const followedGamesRouter = createTRPCRouter({
  news: protectedProcedure
    .input(GetFollowedGamesNewsSchema)
    .output(FollowedGamesNewsSchema)
    .query(({ ctx, input }) =>
      createFollowedGamesService(ctx.prisma).news(
        ctx.session.user.id,
        input.limit,
        ctx.session.user.showNsfw === true,
      ),
    ),
})
