import { ResourceError } from '@/lib/errors'
import {
  GetSoCsSchema,
  GetSoCByIdSchema,
  MobileSoCsOutputSchema,
  SoCOutputSchema,
} from '@/schemas/soc'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'
import { paginate } from '@/server/utils/pagination'
import type { Prisma } from '@orm/client'

export const mobileSocsRouter = createMobileTRPCRouter({
  /**
   * Get SoCs with search, filtering, and pagination
   */
  get: mobilePublicProcedure
    .input(GetSoCsSchema)
    .output(MobileSoCsOutputSchema)
    .query(async ({ ctx, input }) => {
      const { search, limit = 20, offset = 0, page, sortField, sortDirection } = input ?? {}

      const actualOffset = page ? (page - 1) * limit : (offset ?? 0)

      const where: Prisma.SoCWhereInput = search
        ? {
            OR: [
              { name: { equals: search, mode: 'insensitive' as const } },
              {
                manufacturer: { equals: search, mode: 'insensitive' as const },
              },
              { name: { startsWith: search, mode: 'insensitive' as const } },
              {
                manufacturer: {
                  startsWith: search,
                  mode: 'insensitive' as const,
                },
              },
              ...(search.length >= 3
                ? [
                    {
                      name: { contains: search, mode: 'insensitive' as const },
                    },
                    {
                      manufacturer: {
                        contains: search,
                        mode: 'insensitive' as const,
                      },
                    },
                  ]
                : []),
            ],
          }
        : {}

      const orderBy: Prisma.SoCOrderByWithRelationInput[] = []

      if (sortField && sortDirection) {
        switch (sortField) {
          case 'name':
            orderBy.push({ name: sortDirection })
            break
          case 'manufacturer':
            orderBy.push({ manufacturer: sortDirection })
            break
        }
      }

      if (!orderBy.length) {
        orderBy.push({ manufacturer: 'asc' }, { name: 'asc' })
      }

      const [socs, total] = await Promise.all([
        ctx.prisma.soC.findMany({
          where,
          orderBy,
          skip: actualOffset,
          take: limit,
        }),
        ctx.prisma.soC.count({ where }),
      ])

      const pagination = paginate({
        total: total,
        page: page ?? Math.floor(actualOffset / limit) + 1,
        limit: limit,
      })

      return {
        socs,
        pagination,
      }
    }),

  /**
   * Get SoC by ID
   */
  getById: mobilePublicProcedure
    .input(GetSoCByIdSchema)
    .output(SoCOutputSchema)
    .query(async ({ ctx, input }) => {
      const soc = await ctx.prisma.soC.findUnique({ where: { id: input.id } })

      return soc || ResourceError.soc.notFound()
    }),
})
