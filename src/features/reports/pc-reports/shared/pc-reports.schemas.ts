import { z } from 'zod'
import { JsonValueSchema } from '@/schemas/common'
import { PaginationResultSchema, refinePaginationOffset } from '@/schemas/pagination'
import { ApprovalStatus, CustomFieldType, PcOs, Role } from '@orm'

const PC_REPORT_FILTER_LIMIT = 100
const PC_REPORT_SEARCH_MAX_LENGTH = 100
const PC_REPORT_COMMENT_MAX_LENGTH = 1000

const IdListSchema = z.array(z.string().uuid()).max(PC_REPORT_FILTER_LIMIT).optional()

export const GetMobilePcReportsSchema = z
  .object({
    page: z
      .number()
      .int()
      .safe()
      .min(1)
      .default(1)
      .nullable()
      .transform((value) => value ?? 1),
    limit: z.number().int().min(1).max(50).default(20),
    gameId: z.string().uuid().optional(),
    search: z.string().trim().max(PC_REPORT_SEARCH_MAX_LENGTH).optional(),
    systemIds: IdListSchema,
    cpuIds: IdListSchema,
    gpuIds: IdListSchema,
    emulatorIds: IdListSchema,
    performanceIds: z.array(z.number().int().positive()).max(PC_REPORT_FILTER_LIMIT).optional(),
    osList: z.array(z.nativeEnum(PcOs)).max(PC_REPORT_FILTER_LIMIT).optional(),
  })
  .superRefine(refinePaginationOffset)

const BrandSchema = z.object({ name: z.string() })
const HardwareSchema = z.object({
  id: z.string().uuid(),
  modelName: z.string(),
  brand: BrandSchema,
})

export const MobilePcReportSchema = z.object({
  id: z.string().uuid(),
  gameId: z.string().uuid(),
  cpuId: z.string().uuid(),
  gpuId: z.string().uuid().nullable(),
  emulatorId: z.string().uuid(),
  os: z.nativeEnum(PcOs),
  osVersion: z.string(),
  memorySize: z.number().int(),
  notes: z.string().nullable(),
  createdAt: z.date(),
  upVotes: z.number().int().min(0),
  downVotes: z.number().int().min(0),
  commentCount: z.number().int().min(0),
  game: z.object({
    id: z.string().uuid(),
    title: z.string(),
    imageUrl: z.string().nullable(),
    system: z.object({ id: z.string().uuid(), name: z.string() }),
  }),
  cpu: HardwareSchema,
  gpu: HardwareSchema.nullable(),
  emulator: z.object({ id: z.string().uuid(), name: z.string(), logo: z.string().nullable() }),
  performance: z.object({ id: z.number().int(), label: z.string(), rank: z.number().int() }),
  author: z
    .object({
      id: z.string().uuid(),
      name: z.string().nullable(),
      profileImage: z.string().nullable(),
    })
    .nullable(),
})

export const MobilePcReportsPageSchema = z.object({
  listings: z.array(MobilePcReportSchema),
  pagination: PaginationResultSchema,
})

export const MobilePcReportDetailSchema = MobilePcReportSchema.omit({ commentCount: true }).extend({
  status: z.nativeEnum(ApprovalStatus),
  userVote: z.boolean().nullable(),
  customFieldValues: z.array(
    z.object({
      id: z.string().uuid(),
      value: JsonValueSchema,
      customFieldDefinition: z.object({
        id: z.string().uuid(),
        name: z.string(),
        label: z.string(),
        type: z.nativeEnum(CustomFieldType),
        options: JsonValueSchema,
        rangeUnit: z.string().nullable(),
        displayOrder: z.number().int(),
      }),
    }),
  ),
})

export const MobilePcReportVoteResultSchema = z.object({ userVote: z.boolean().nullable() })

export const GetMobilePcReportCommentsSchema = z.object({ pcListingId: z.string().uuid() })

export const CreateMobilePcReportCommentSchema = z.object({
  pcListingId: z.string().uuid(),
  content: z.string().trim().min(1).max(PC_REPORT_COMMENT_MAX_LENGTH),
  parentId: z.string().uuid().nullable().optional(),
})

export const PcReportCommentVoteResultSchema = z.object({
  userVote: z.boolean().nullable(),
  score: z.number().int(),
})

const CommentUserSchema = z.object({
  id: z.string().uuid(),
  name: z.string().nullable(),
  profileImage: z.string().nullable(),
  role: z.nativeEnum(Role),
})

export const MobilePcReportCommentSchema = z.object({
  id: z.string().uuid(),
  content: z.string(),
  pcListingId: z.string().uuid(),
  parentId: z.string().uuid().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
  deletedAt: z.date().nullable(),
  isEdited: z.boolean(),
  score: z.number().int(),
  userVote: z.boolean().nullable(),
  user: CommentUserSchema,
})

export const MobilePcReportCommentChangeSchema = MobilePcReportCommentSchema.omit({
  userVote: true,
})

export const MobilePcReportCommentThreadSchema = z.object({
  comments: z.array(MobilePcReportCommentSchema),
  _count: z.object({ comments: z.number().int().min(0) }),
  pinnedComment: z
    .object({
      comment: MobilePcReportCommentSchema,
      isReply: z.boolean(),
      parentId: z.string().uuid().nullable(),
      pinnedBy: z.object({ id: z.string().uuid(), name: z.string().nullable() }).nullable(),
      pinnedAt: z.date().nullable(),
    })
    .nullable(),
})
