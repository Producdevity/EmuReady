import { describe, expect, it, vi } from 'vitest'
import { NotificationSubjectType } from '@orm'
import { type PrismaClient } from '@orm/client'
import { NotificationSubjectRepository } from './notification-subject.repository'

const pcListing = {
  id: 'pc-1',
  authorId: 'author-1',
  status: 'APPROVED',
  gameId: 'game-1',
  game: { title: 'Bloodborne' },
  cpu: { modelName: 'Ryzen 7 7800X3D', brand: { name: 'AMD' } },
  gpu: { modelName: 'RTX 4070', brand: { name: 'NVIDIA' } },
  emulator: { name: 'shadPS4' },
}

describe('NotificationSubjectRepository.findReport', () => {
  it('names the CPU and GPU of a PC Report', async () => {
    const findUnique = vi.fn().mockResolvedValue(pcListing)
    const prisma = { pcListing: { findUnique } } as unknown as PrismaClient

    const subject = await new NotificationSubjectRepository(prisma).findReport(
      NotificationSubjectType.PC_LISTING,
      'pc-1',
    )

    expect(subject?.snapshot).toEqual({
      reportType: 'pc',
      id: 'pc-1',
      gameTitle: 'Bloodborne',
      hardware: 'AMD Ryzen 7 7800X3D / NVIDIA RTX 4070',
      emulator: 'shadPS4',
    })
  })

  it('falls back to integrated graphics when a PC Report has no GPU', async () => {
    const findUnique = vi.fn().mockResolvedValue({ ...pcListing, gpu: null })
    const prisma = { pcListing: { findUnique } } as unknown as PrismaClient

    const subject = await new NotificationSubjectRepository(prisma).findReport(
      NotificationSubjectType.PC_LISTING,
      'pc-1',
    )

    expect(subject?.snapshot.hardware).toBe('AMD Ryzen 7 7800X3D / integrated graphics')
    expect(subject?.device).toBeNull()
    expect(subject?.soc).toBeNull()
  })

  it('returns null when the PC Report does not exist', async () => {
    const findUnique = vi.fn().mockResolvedValue(null)
    const prisma = { pcListing: { findUnique } } as unknown as PrismaClient

    await expect(
      new NotificationSubjectRepository(prisma).findReport(
        NotificationSubjectType.PC_LISTING,
        'missing',
      ),
    ).resolves.toBeNull()
  })
})

describe('NotificationSubjectRepository.findComment', () => {
  it('maps a Handheld Report comment that is not deleted to its report', async () => {
    const findFirst = vi
      .fn()
      .mockResolvedValue({ id: 'comment-1', userId: 'user-1', listingId: 'listing-1' })
    const prisma = { comment: { findFirst } } as unknown as PrismaClient

    const comment = await new NotificationSubjectRepository(prisma).findComment(
      NotificationSubjectType.COMMENT,
      'comment-1',
    )

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'comment-1', deletedAt: null } }),
    )
    expect(comment).toEqual({
      id: 'comment-1',
      authorId: 'user-1',
      reportSubjectType: NotificationSubjectType.LISTING,
      reportId: 'listing-1',
    })
  })

  it('maps a PC comment that is not deleted to its PC Report', async () => {
    const findFirst = vi
      .fn()
      .mockResolvedValue({ id: 'comment-1', userId: 'user-1', pcListingId: 'pc-1' })
    const prisma = { pcListingComment: { findFirst } } as unknown as PrismaClient

    const comment = await new NotificationSubjectRepository(prisma).findComment(
      NotificationSubjectType.PC_COMMENT,
      'comment-1',
    )

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'comment-1', deletedAt: null } }),
    )
    expect(comment).toEqual({
      id: 'comment-1',
      authorId: 'user-1',
      reportSubjectType: NotificationSubjectType.PC_LISTING,
      reportId: 'pc-1',
    })
  })

  it('returns null when the PC comment does not exist or is deleted', async () => {
    const findFirst = vi.fn().mockResolvedValue(null)
    const prisma = { pcListingComment: { findFirst } } as unknown as PrismaClient

    await expect(
      new NotificationSubjectRepository(prisma).findComment(
        NotificationSubjectType.PC_COMMENT,
        'missing',
      ),
    ).resolves.toBeNull()
  })
})
