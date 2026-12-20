import { createTRPCRouter } from '@/server/api/trpc'
import { adminRouter } from './listings/admin'
import { commentsRouter } from './listings/comments'
import { coreRouter } from './listings/core'

export const listingsRouter = createTRPCRouter({
  ...coreRouter._def.procedures,

  createComment: commentsRouter.create,
  getSortedComments: commentsRouter.getSorted,
  editComment: commentsRouter.edit,
  deleteComment: commentsRouter.delete,
  voteComment: commentsRouter.vote,
  pinComment: commentsRouter.pinComment,
  unpinComment: commentsRouter.unpinComment,

  moderatorInfo: adminRouter.moderatorInfo,
  getPending: adminRouter.getPending,
  approveListing: adminRouter.approve,
  rejectListing: adminRouter.reject,
  resetToPending: adminRouter.resetToPending,
  bulkApproveListing: adminRouter.bulkApprove,
  bulkRejectListing: adminRouter.bulkReject,
  autoRejectRiskyListingsPreview: adminRouter.autoRejectRiskyPreview,
  autoRejectRiskyListings: adminRouter.autoRejectRisky,
  getProcessed: adminRouter.getProcessed,
  overrideApprovalStatus: adminRouter.overrideStatus,
  stats: adminRouter.stats,

  getAllListings: adminRouter.get,
  getForEdit: adminRouter.getForEdit,
  updateListingAdmin: adminRouter.updateListing,
  getListingConfig: adminRouter.getListingConfig,
})
