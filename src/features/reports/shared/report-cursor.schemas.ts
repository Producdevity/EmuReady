import * as z from 'zod'

const REPORTS_PAGE_SIZE = { default: 20, max: 50 } as const

const CURSOR_SEPARATOR = '_'

interface ReportCursor {
  createdAt: Date
  id: string
}

export function encodeReportCursor(position: ReportCursor): string {
  return `${position.createdAt.toISOString()}${CURSOR_SEPARATOR}${position.id}`
}

const ReportCursorSchema = z
  .string()
  .max(100)
  .transform((value, ctx): ReportCursor => {
    const [createdAtText = '', idText, ...rest] = value.split(CURSOR_SEPARATOR)
    const createdAt = new Date(createdAtText)
    const id = z.uuid().safeParse(idText)
    const isCanonicalDate =
      !Number.isNaN(createdAt.getTime()) && createdAt.toISOString() === createdAtText

    if (rest.length > 0 || !isCanonicalDate || !id.success) {
      ctx.addIssue({ code: 'custom', message: 'Invalid cursor' })
      return z.NEVER
    }
    return { createdAt, id: id.data }
  })

export const ReportCursorPageFields = {
  limit: z.number().int().min(1).max(REPORTS_PAGE_SIZE.max).default(REPORTS_PAGE_SIZE.default),
  cursor: ReportCursorSchema.optional(),
}
