import { BookmarkRepository } from '@/features/bookmarks/server/bookmark.repository'
import {
  BookmarkCountsOutputSchema,
  BookmarkStatusOutputSchema,
  BulkBookmarkStatusOutputSchema,
  ListingBookmarksOutputSchema,
  PcListingBookmarksOutputSchema,
} from '@/features/bookmarks/shared/bookmark-output.schemas'
import {
  BookmarkedReportSchema,
  GetBookmarkCountsSchema,
  GetBulkBookmarkStatusesSchema,
  GetReportBookmarksSchema,
} from '@/features/bookmarks/shared/bookmark.schemas'
import { MutationSuccessSchema } from '@/schemas/common'
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/api/trpc'
import { assertNotShadowBanned } from '@/server/policies/shadow-ban.policy'

export const bookmarksRouter = createTRPCRouter({
  bookmark: protectedProcedure
    .input(BookmarkedReportSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await assertNotShadowBanned(ctx.prisma, ctx.session.user.id)
      const repo = new BookmarkRepository(ctx.prisma)
      await repo.bookmark(input.reportType, ctx.session.user.id, input.reportId)
      return { success: true }
    }),

  unbookmark: protectedProcedure
    .input(BookmarkedReportSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repo = new BookmarkRepository(ctx.prisma)
      await repo.unbookmark(input.reportType, ctx.session.user.id, input.reportId)
      return { success: true }
    }),

  isBookmarked: publicProcedure
    .input(BookmarkedReportSchema)
    .output(BookmarkStatusOutputSchema)
    .query(async ({ ctx, input }) => {
      const userId = ctx.session?.user?.id
      if (!userId) return { isBookmarked: false }
      const repo = new BookmarkRepository(ctx.prisma)
      return { isBookmarked: await repo.isBookmarked(input.reportType, userId, input.reportId) }
    }),

  getBulkStatuses: publicProcedure
    .input(GetBulkBookmarkStatusesSchema)
    .output(BulkBookmarkStatusOutputSchema)
    .query(async ({ ctx, input }) => {
      const userId = ctx.session?.user?.id
      if (!userId) return { statuses: {} }
      const repo = new BookmarkRepository(ctx.prisma)
      return { statuses: await repo.bulkStatuses(input.reportType, userId, input.reportIds) }
    }),

  getListingBookmarks: publicProcedure
    .input(GetReportBookmarksSchema)
    .output(ListingBookmarksOutputSchema)
    .query(({ ctx, input }) =>
      new BookmarkRepository(ctx.prisma).listHandheld(input, {
        requestingUserId: ctx.session?.user?.id,
        requestingUserRole: ctx.session?.user?.role,
      }),
    ),

  getPcListingBookmarks: publicProcedure
    .input(GetReportBookmarksSchema)
    .output(PcListingBookmarksOutputSchema)
    .query(({ ctx, input }) =>
      new BookmarkRepository(ctx.prisma).listPc(input, {
        requestingUserId: ctx.session?.user?.id,
        requestingUserRole: ctx.session?.user?.role,
      }),
    ),

  getCounts: publicProcedure
    .input(GetBookmarkCountsSchema)
    .output(BookmarkCountsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repo = new BookmarkRepository(ctx.prisma)
      return repo.counts(input.userId, {
        requestingUserId: ctx.session?.user?.id,
        requestingUserRole: ctx.session?.user?.role,
      })
    }),
})
