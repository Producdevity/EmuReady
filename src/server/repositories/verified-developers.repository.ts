import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import {
  CREATED_VERIFIED_DEVELOPER_SELECT,
  DEVELOPER_CANDIDATE_SELECT,
  VERIFIED_DEVELOPER_ORDER,
  VERIFIED_DEVELOPER_SELECT,
  VERIFIED_DEVELOPER_SUBJECT_SELECT,
  VERIFIED_EMULATOR_SELECT,
  VERIFIED_PAIR_SELECT,
  verifiedDeveloperOrderBy,
  verifiedDeveloperWhere,
  type VerifiedDeveloperFilters,
  type VerifiedDeveloperSort,
} from '@/server/persistence/verified-developer.prisma'

interface DeveloperEmulatorPair {
  userId: string
  emulatorId: string
}

export class VerifiedDeveloperPairs {
  private readonly keys: ReadonlySet<string>

  constructor(pairs: DeveloperEmulatorPair[]) {
    this.keys = new Set(pairs.map((pair) => pairKey(pair.userId, pair.emulatorId)))
  }

  has(userId: string | null | undefined, emulatorId: string): boolean {
    return userId ? this.keys.has(pairKey(userId, emulatorId)) : false
  }
}

function pairKey(userId: string, emulatorId: string): string {
  return `${userId}:${emulatorId}`
}

export class VerifiedDeveloperRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async isVerified(userId: string, emulatorId: string): Promise<boolean> {
    const developer = await this.prisma.verifiedDeveloper.findUnique({
      where: { userId_emulatorId: { userId, emulatorId } },
      select: { id: true },
    })
    return developer !== null
  }

  async emulatorIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.verifiedDeveloper.findMany({
      where: { userId },
      select: { emulatorId: true },
    })
    return rows.map((row) => row.emulatorId)
  }

  async emulators(userId: string) {
    const rows = await this.prisma.verifiedDeveloper.findMany({
      where: { userId },
      select: { emulator: { select: VERIFIED_EMULATOR_SELECT } },
      orderBy: VERIFIED_DEVELOPER_ORDER,
    })
    return rows.map((row) => row.emulator)
  }

  async verifiedPairs(pairs: DeveloperEmulatorPair[]): Promise<VerifiedDeveloperPairs> {
    if (pairs.length === 0) return new VerifiedDeveloperPairs([])
    const rows = await this.prisma.verifiedDeveloper.findMany({
      where: { OR: pairs },
      select: VERIFIED_PAIR_SELECT,
    })
    return new VerifiedDeveloperPairs(rows)
  }

  async page(
    filters: VerifiedDeveloperFilters,
    sort: VerifiedDeveloperSort,
    page: { skip: number; take: number },
  ) {
    const where = verifiedDeveloperWhere(filters)
    const [records, total] = await Promise.all([
      this.prisma.verifiedDeveloper.findMany({
        where,
        select: VERIFIED_DEVELOPER_SELECT,
        orderBy: verifiedDeveloperOrderBy(sort),
        skip: page.skip,
        take: page.take,
      }),
      this.prisma.verifiedDeveloper.count({ where }),
    ])
    return { records, total }
  }

  async totals() {
    const [developers, emulators] = await Promise.all([
      this.prisma.verifiedDeveloper.groupBy({ by: ['userId'] }),
      this.prisma.verifiedDeveloper.groupBy({ by: ['emulatorId'] }),
    ])
    return { developers: developers.length, emulators: emulators.length }
  }

  findSubject(id: string) {
    return this.prisma.verifiedDeveloper.findUnique({
      where: { id },
      select: VERIFIED_DEVELOPER_SUBJECT_SELECT,
    })
  }

  findCandidate(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: DEVELOPER_CANDIDATE_SELECT,
    })
  }

  findEmulator(emulatorId: string) {
    return this.prisma.emulator.findUnique({
      where: { id: emulatorId },
      select: { id: true, name: true },
    })
  }

  create(data: { userId: string; emulatorId: string; verifiedBy: string; notes?: string | null }) {
    return this.prisma.verifiedDeveloper.create({ data, select: CREATED_VERIFIED_DEVELOPER_SELECT })
  }

  update(id: string, data: { emulatorId: string; notes?: string | null }) {
    return this.prisma.verifiedDeveloper.update({
      where: { id },
      data,
      select: VERIFIED_DEVELOPER_SELECT,
    })
  }

  async delete(id: string): Promise<void> {
    await this.prisma.verifiedDeveloper.delete({ where: { id } })
  }
}
