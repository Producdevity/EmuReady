import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { ms } from '@/utils/time'
import { BaseRepository } from './base.repository'
import type { GetAuditLogsSchema } from '@/schemas/audit'
import type { Prisma, AuditAction, AuditEntityType } from '@orm/client'
import type { z } from 'zod'

export class AuditLogsRepository extends BaseRepository {
  static readonly includes = {
    default: {
      actor: { select: { id: true, name: true, email: true, role: true } },
      targetUser: { select: { id: true, name: true, email: true, role: true } },
    } satisfies Prisma.AuditLogInclude,
  } as const

  async create(data: {
    actorId?: string | null
    action: AuditAction
    entityType: AuditEntityType
    entityId?: string | null
    targetUserId?: string | null
    metadata?: Prisma.InputJsonValue | null
    ipAddress?: string | null
    userAgent?: string | null
    requestId?: string | null
  }) {
    return this.handleDatabaseOperation(
      () =>
        this.prisma.auditLog.create({
          data: {
            actorId: data.actorId ?? null,
            action: data.action,
            entityType: data.entityType,
            entityId: data.entityId ?? null,
            targetUserId: data.targetUserId ?? null,
            metadata: data.metadata ?? undefined,
            ipAddress: data.ipAddress ?? null,
            userAgent: data.userAgent ?? null,
            requestId: data.requestId ?? null,
          },
        }),
      'AuditLog',
    )
  }

  async stats() {
    const now = new Date()
    const last24Hours = new Date(now.getTime() - ms.days(1))
    const last7Days = new Date(now.getTime() - ms.days(7))
    const last30Days = new Date(now.getTime() - ms.days(30))

    const [totalLogs, logsLast24h, logsLast7d, logsLast30d] = await Promise.all([
      this.prisma.auditLog.count(),
      this.prisma.auditLog.count({ where: { createdAt: { gte: last24Hours } } }),
      this.prisma.auditLog.count({ where: { createdAt: { gte: last7Days } } }),
      this.prisma.auditLog.count({ where: { createdAt: { gte: last30Days } } }),
    ])

    return { totalLogs, logsLast24h, logsLast7d, logsLast30d }
  }

  async list(params: z.output<typeof GetAuditLogsSchema>) {
    const {
      search,
      action,
      entityType,
      actorId,
      targetUserId,
      dateFrom,
      dateTo,
      sortField,
      sortDirection,
    } = params

    const pagination = resolvePagination(params)

    const where: Prisma.AuditLogWhereInput = {}

    if (action) where.action = action
    if (entityType) where.entityType = entityType
    if (actorId) where.actorId = actorId
    if (targetUserId) where.targetUserId = targetUserId

    if (dateFrom || dateTo) {
      where.createdAt = {
        ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
        ...(dateTo ? { lte: new Date(dateTo) } : {}),
      }
    }

    if (search && search.trim()) {
      const term = search.trim()
      where.OR = [
        { actor: { name: { contains: term, mode: this.mode } } },
        { actor: { email: { contains: term, mode: this.mode } } },
        { targetUser: { name: { contains: term, mode: this.mode } } },
        { targetUser: { email: { contains: term, mode: this.mode } } },
        { entityId: { contains: term, mode: this.mode } },
        { requestId: { contains: term, mode: this.mode } },
        { ipAddress: { contains: term, mode: this.mode } },
        { userAgent: { contains: term, mode: this.mode } },
      ]
    }

    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: [{ [sortField]: sortDirection }, { id: sortDirection }],
        include: AuditLogsRepository.includes.default,
      }),
      this.prisma.auditLog.count({ where }),
    ])

    return {
      logs,
      pagination: paginationResult(total, pagination),
    }
  }

  async byId(id: string) {
    return this.prisma.auditLog.findUnique({
      where: { id },
      include: AuditLogsRepository.includes.default,
    })
  }
}
