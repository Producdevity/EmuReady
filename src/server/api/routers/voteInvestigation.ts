import {
  getUserVotes,
  getVotesOnAuthorListings,
  analyzeVotePatterns,
} from '@/features/reports/votes/server/vote-investigation.service'
import { createVoteModerationService } from '@/features/reports/votes/server/vote-moderation.service'
import {
  GetUserVotesSchema,
  GetVotesOnAuthorListingsSchema,
  GetVotePatternAnalysisSchema,
  NullifyUserVotesSchema,
  RestoreUserVotesSchema,
} from '@/schemas/voteInvestigation'
import { createTRPCRouter, permissionProcedure } from '@/server/api/trpc'
import { PERMISSIONS } from '@/utils/permission-system'

const manageBansProcedure = permissionProcedure(PERMISSIONS.MANAGE_USER_BANS)

export const voteInvestigationRouter = createTRPCRouter({
  getUserVotes: manageBansProcedure
    .input(GetUserVotesSchema)
    .query(({ ctx, input }) => getUserVotes(ctx.prisma, input)),

  getVotesOnAuthorListings: manageBansProcedure
    .input(GetVotesOnAuthorListingsSchema)
    .query(({ ctx, input }) => getVotesOnAuthorListings(ctx.prisma, input)),

  analyzePatterns: manageBansProcedure
    .input(GetVotePatternAnalysisSchema)
    .query(({ ctx, input }) => analyzeVotePatterns(ctx.prisma, input.userId)),

  nullifyVotes: manageBansProcedure.input(NullifyUserVotesSchema).mutation(({ ctx, input }) =>
    createVoteModerationService(ctx.prisma).nullify(input, {
      actorId: ctx.session.user.id,
      headers: ctx.headers,
    }),
  ),

  restoreVotes: manageBansProcedure.input(RestoreUserVotesSchema).mutation(({ ctx, input }) =>
    createVoteModerationService(ctx.prisma).restore(input, {
      actorId: ctx.session.user.id,
      headers: ctx.headers,
    }),
  ),
})
