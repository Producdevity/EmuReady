import * as z from 'zod'
import { CHAR_LIMITS, PAGINATION } from '@/data/constants'
import { ReportTargetSchema } from '@/features/reports/shared/report.schemas'
import { PublicAuthorSchema } from '@/schemas/common'
import { Role } from '@orm'

const ReportCommentContentSchema = z.string().trim().min(1).max(CHAR_LIMITS.COMMENT)

export const CommentSortSchema = z.enum(['newest', 'oldest', 'popular'])

const ThreadPageFields = {
  sortBy: CommentSortSchema.default('newest'),
  limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).optional(),
  offset: z.number().int().min(0).default(0),
}

const NewCommentFields = {
  content: ReportCommentContentSchema,
  parentId: z.uuid().nullable().optional(),
}

export const HandheldReportCommentsSchema = z.object({ listingId: z.uuid() })
export const PcReportCommentsSchema = z.object({ pcListingId: z.uuid() })

export const GetCommentThreadSchema = ReportTargetSchema.extend(ThreadPageFields)

export const CreateReportCommentSchema = ReportTargetSchema.extend(NewCommentFields)

export const CreateHandheldCommentSchema = HandheldReportCommentsSchema.extend(NewCommentFields)
export const CreatePcCommentSchema = PcReportCommentsSchema.extend(NewCommentFields)

export const ReportCommentIdSchema = z.object({ commentId: z.uuid() })

export const EditReportCommentSchema = ReportCommentIdSchema.extend({
  content: ReportCommentContentSchema,
})

export const VoteReportCommentSchema = ReportCommentIdSchema.extend({
  value: z.boolean().nullable(),
})

export const PinReportCommentSchema = ReportTargetSchema.extend({
  commentId: z.uuid(),
  replaceExisting: z.boolean().default(false),
})

export const CommentThreadPageSchema = z.object(ThreadPageFields)

export const CommentVoteResultSchema = z.object({
  userVote: z.boolean().nullable(),
  score: z.number().int(),
})

export const PinnedCommentResultSchema = z.object({
  id: z.uuid(),
  pinnedCommentId: z.uuid().nullable(),
  pinnedAt: z.date().nullable(),
})

export const UnpinnedCommentResultSchema = z.object({ success: z.literal(true) })

export const DeletedCommentSchema = z.object({ id: z.uuid() })

const CommentAuthorSchema = PublicAuthorSchema.extend({ role: z.enum(Role) })

const CommentFields = {
  id: z.uuid(),
  content: z.string(),
  parentId: z.uuid().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
  isEdited: z.boolean(),
  deletedAt: z.date().nullable(),
  score: z.number().int(),
  user: CommentAuthorSchema,
}

export const ReportCommentSchema = z.object(CommentFields)

export const HandheldReportCommentSchema = ReportCommentSchema.extend(
  HandheldReportCommentsSchema.shape,
)
export const PcReportCommentSchema = ReportCommentSchema.extend(PcReportCommentsSchema.shape)

const ViewerVoteFields = { userVote: z.boolean().nullable() }

const ViewedCommentSchema = ReportCommentSchema.extend(ViewerVoteFields)

interface ThreadCommentOutput extends z.output<typeof ViewedCommentSchema> {
  replies: ThreadCommentOutput[]
  replyCount: number
}

const ThreadCommentSchema: z.ZodType<ThreadCommentOutput> = z.lazy(() =>
  ViewedCommentSchema.extend({
    replies: z.array(ThreadCommentSchema),
    replyCount: z.number().int().min(0),
  }),
)

function pinnedCommentSchema<Comment extends z.ZodType, PinnedBy extends z.ZodType>(
  comment: Comment,
  pinnedBy: PinnedBy,
) {
  return z
    .object({
      comment,
      isReply: z.boolean(),
      parentId: z.uuid().nullable(),
      pinnedBy: pinnedBy.nullable(),
      pinnedAt: z.date().nullable(),
    })
    .nullable()
}

export const CommentThreadSchema = z.object({
  comments: z.array(ThreadCommentSchema),
  pinnedComment: pinnedCommentSchema(ThreadCommentSchema, CommentAuthorSchema),
  total: z.number().int().min(0),
  hasMore: z.boolean(),
})

function flatThreadSchema<Comment extends z.ZodType>(comment: Comment) {
  return z.object({
    comments: z.array(comment),
    _count: z.object({ comments: z.number().int().min(0) }),
    pinnedComment: pinnedCommentSchema(comment, CommentAuthorSchema.pick({ id: true, name: true })),
  })
}

export const HandheldFlatCommentThreadSchema = flatThreadSchema(
  HandheldReportCommentSchema.extend(ViewerVoteFields),
)
export const PcFlatCommentThreadSchema = flatThreadSchema(
  PcReportCommentSchema.extend(ViewerVoteFields),
)

export const CommentVotesSchema = z.record(z.uuid(), z.boolean().nullable())
