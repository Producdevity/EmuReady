import { type z } from 'zod'
import { AppError } from '@/lib/errors'
import { type ExportPermissionLogsSchema, type GetPermissionLogsSchema } from '@/schemas/permission'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { ms } from '@/utils/time'
import { Prisma } from '@orm/client'
import { PermissionLogRepository } from './permission-log.repository'

export class PermissionLogService {
  constructor(private readonly repository: PermissionLogRepository) {}

  async list(input: z.output<typeof GetPermissionLogsSchema>) {
    const pagination = resolvePagination(input)
    const { logs, total } = await this.repository.list({
      filter: input,
      sortField: input.sortField ?? 'createdAt',
      sortDirection: input.sortDirection ?? Prisma.SortOrder.desc,
      pagination,
    })

    return { logs, pagination: paginationResult(total, pagination) }
  }

  async stats() {
    const now = new Date()
    const last24Hours = new Date(now.getTime() - ms.days(1))
    const last7Days = new Date(now.getTime() - ms.days(7))
    const last30Days = new Date(now.getTime() - ms.days(30))

    const {
      totalLogs,
      logsLast24h,
      logsLast7d,
      logsLast30d,
      actionBreakdown,
      roleBreakdown,
      recentActivity,
    } = await this.repository.stats({ last24Hours, last7Days, last30Days })

    return {
      summary: {
        totalLogs,
        logsLast24h,
        logsLast7d,
        logsLast30d,
        changeRate24h: logsLast24h,
        changeRate7d: logsLast7d - logsLast24h,
        changeRate30d: logsLast30d - logsLast7d,
      },
      actionBreakdown: actionBreakdown.map((item) => ({
        action: item.action,
        count: item._count.id,
      })),
      roleBreakdown: roleBreakdown.map((item) => ({
        role: item.targetRole,
        count: item._count.id,
      })),
      recentActivity,
    }
  }

  async byId(id: string) {
    const log = await this.repository.findDetail(id)
    return log || AppError.notFound('Permission log')
  }

  timeline(permissionId: string, limit: number) {
    return this.repository.listForPermission(permissionId, limit)
  }

  userActivity(userId: string, limit: number) {
    return this.repository.listForUser(userId, limit)
  }

  async export(input: z.output<typeof ExportPermissionLogsSchema>) {
    const { format, ...filter } = input
    const logs = await this.repository.listForExport(filter)

    if (format === 'json') {
      return {
        format: 'json',
        data: logs,
        generatedAt: new Date().toISOString(),
        totalRecords: logs.length,
      }
    }

    const headers = [
      'Date',
      'Action',
      'User Name',
      'User Email',
      'User Role',
      'Target Role',
      'Permission Key',
      'Permission Label',
      'Permission Category',
      'Metadata',
    ]

    const csvData = logs.map((log) => [
      log.createdAt.toISOString(),
      log.action,
      log.user?.name || '',
      log.user?.email || '',
      log.user?.role || '',
      log.targetRole || '',
      log.permission?.key || '',
      log.permission?.label || '',
      log.permission?.category || '',
      JSON.stringify(log.metadata || {}),
    ])

    return {
      format: 'csv',
      headers,
      data: csvData,
      generatedAt: new Date().toISOString(),
      totalRecords: logs.length,
    }
  }
}

export function createPermissionLogService(prisma: PrismaRepositoryClient): PermissionLogService {
  return new PermissionLogService(new PermissionLogRepository(prisma))
}
