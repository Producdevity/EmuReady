import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type ResolvedPagination } from '@/server/utils/pagination'
import { Prisma } from '@orm/client'
import {
  PERMISSION_LOG_DETAIL_INCLUDE,
  PERMISSION_LOG_LIST_INCLUDE,
  PERMISSION_LOG_RECENT_INCLUDE,
  PERMISSION_LOG_TIMELINE_INCLUDE,
  PERMISSION_LOG_USER_ACTIVITY_INCLUDE,
  permissionLogListOrderBy,
  permissionLogListWhere,
  type PermissionLogFilter,
  type PermissionLogSortField,
} from './persistence/permission-log.prisma'

export interface PermissionLogListQuery {
  filter: PermissionLogFilter
  sortField: PermissionLogSortField
  sortDirection: Prisma.SortOrder
  pagination: ResolvedPagination
}

export interface PermissionLogStatsWindows {
  last24Hours: Date
  last7Days: Date
  last30Days: Date
}

export class PermissionLogRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async list(query: PermissionLogListQuery) {
    const where = permissionLogListWhere(query.filter)
    const [logs, total] = await Promise.all([
      this.prisma.permissionActionLog.findMany({
        where,
        orderBy: permissionLogListOrderBy(query.sortField, query.sortDirection),
        skip: query.pagination.skip,
        take: query.pagination.take,
        include: PERMISSION_LOG_LIST_INCLUDE,
      }),
      this.prisma.permissionActionLog.count({ where }),
    ])
    return { logs, total }
  }

  async stats(windows: PermissionLogStatsWindows) {
    const [
      totalLogs,
      logsLast24h,
      logsLast7d,
      logsLast30d,
      actionBreakdown,
      roleBreakdown,
      recentActivity,
    ] = await Promise.all([
      this.prisma.permissionActionLog.count(),
      this.prisma.permissionActionLog.count({ where: { createdAt: { gte: windows.last24Hours } } }),
      this.prisma.permissionActionLog.count({ where: { createdAt: { gte: windows.last7Days } } }),
      this.prisma.permissionActionLog.count({ where: { createdAt: { gte: windows.last30Days } } }),
      this.prisma.permissionActionLog.groupBy({
        by: ['action'],
        _count: { id: true },
        where: { createdAt: { gte: windows.last30Days } },
      }),
      this.prisma.permissionActionLog.groupBy({
        by: ['targetRole'],
        _count: { id: true },
        where: { targetRole: { not: null }, createdAt: { gte: windows.last30Days } },
      }),
      this.prisma.permissionActionLog.findMany({
        take: 10,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        include: PERMISSION_LOG_RECENT_INCLUDE,
      }),
    ])
    return {
      totalLogs,
      logsLast24h,
      logsLast7d,
      logsLast30d,
      actionBreakdown,
      roleBreakdown,
      recentActivity,
    }
  }

  findDetail(id: string) {
    return this.prisma.permissionActionLog.findUnique({
      where: { id },
      include: PERMISSION_LOG_DETAIL_INCLUDE,
    })
  }

  listForPermission(permissionId: string, take: number) {
    return this.prisma.permissionActionLog.findMany({
      where: { permissionId },
      orderBy: { createdAt: Prisma.SortOrder.desc },
      take,
      include: PERMISSION_LOG_TIMELINE_INCLUDE,
    })
  }

  listForUser(userId: string, take: number) {
    return this.prisma.permissionActionLog.findMany({
      where: { userId },
      orderBy: { createdAt: Prisma.SortOrder.desc },
      take,
      include: PERMISSION_LOG_USER_ACTIVITY_INCLUDE,
    })
  }

  listForExport(filter: PermissionLogFilter) {
    return this.prisma.permissionActionLog.findMany({
      where: permissionLogListWhere(filter),
      orderBy: { createdAt: Prisma.SortOrder.desc },
      include: PERMISSION_LOG_LIST_INCLUDE,
    })
  }
}
