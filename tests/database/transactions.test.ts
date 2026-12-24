import { afterAll, describe, expect, it, vi } from 'vitest'
import {
  isTransactionClient,
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('transactions')
const { db } = fixtures

class TestRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  clientOfTransaction() {
    return this.inTransaction((tx) => Promise.resolve(tx))
  }

  clientForEvent() {
    return this.requireTransaction()
  }
}

afterAll(() => fixtures.cleanup())

describe('repository transactions', () => {
  it('opens a transaction on the plain client', async () => {
    const open = vi.spyOn(db, '$transaction')
    const tx = await new TestRepository(db).clientOfTransaction()

    expect(open).toHaveBeenCalledOnce()
    expect(isTransactionClient(db)).toBe(false)
    expect(isTransactionClient(tx)).toBe(true)
  })

  it('joins the transaction it was built on', async () => {
    await db.$transaction(async (tx) => {
      const repository = new TestRepository(tx)

      expect(await repository.clientOfTransaction()).toBe(tx)
      expect(repository.clientForEvent()).toBe(tx)
    })
  })

  it('refuses to record an event outside a transaction', () => {
    expect(() => new TestRepository(db).clientForEvent()).toThrow(
      'This write must be part of a transaction',
    )
  })
})
