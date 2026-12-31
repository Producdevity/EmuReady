import { describe, it, expect } from 'vitest'
import { ApprovalStatus, type ListingDeveloperVerification } from '@orm/client'
import {
  getPerformanceQualityScore,
  getVerificationBoost,
  calculateListingScore,
  calculateTrustBoost,
  calculateVoteWeight,
  calculateRecencyWeight,
  aggregateSystemScore,
  calculateConfidenceLevel,
  aggregateByEmulator,
  aggregateBySystem,
  type ScoringListingWithMetadata,
} from './compatibility-scoring'

function verifications(count: number): ListingDeveloperVerification[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `verification-${index}`,
    listingId: 'test-id',
    verifiedBy: `developer-${index}`,
    verifiedAt: new Date('2026-01-01'),
    notes: null,
  }))
}

function gameOf(systemId: string, gameId: string): ScoringListingWithMetadata['game'] {
  return {
    id: gameId,
    title: 'Game',
    normalizedTitle: 'game',
    searchTitle: null,
    systemId,
    system: { id: systemId, name: systemId, key: systemId, tgdbPlatformId: null },
    createdAt: new Date(),
    status: ApprovalStatus.APPROVED,
    imageUrl: null,
    boxartUrl: null,
    bannerUrl: null,
    tgdbGameId: null,
    metadata: null,
    isErotic: false,
    ageRating: null,
    submittedBy: null,
    submittedAt: null,
    approvedAt: null,
    approvedBy: null,
  }
}

function report(
  rank: number,
  overrides: Partial<ScoringListingWithMetadata> = {},
): ScoringListingWithMetadata {
  return {
    id: 'report-1',
    performanceId: rank,
    performance: { id: rank, rank, label: 'Test', description: null },
    successRate: 0.8,
    voteCount: 10,
    upvoteCount: 8,
    downvoteCount: 2,
    emulator: { id: 'emulator-1', name: 'Emulator', logo: null },
    game: gameOf('system-1', 'game-1'),
    isVerifiedDeveloper: false,
    developerVerifications: [],
    createdAt: new Date(),
    ...overrides,
  }
}

describe('Trust Boost Calculation', () => {
  it('should return 0 for negative trust scores', () => {
    expect(calculateTrustBoost(-10)).toBe(0)
    expect(calculateTrustBoost(-1)).toBe(0)
  })

  it('should return 0 for zero trust score', () => {
    expect(calculateTrustBoost(0)).toBe(0)
  })

  it('should calculate linear boost for positive trust scores', () => {
    expect(calculateTrustBoost(10)).toBe(1)
    expect(calculateTrustBoost(25)).toBe(2.5)
  })

  it('should cap boost at 5 points', () => {
    expect(calculateTrustBoost(50)).toBe(5)
    expect(calculateTrustBoost(60)).toBe(5)
    expect(calculateTrustBoost(100)).toBe(5)
    expect(calculateTrustBoost(1000)).toBe(5)
  })
})

describe('Performance Quality Score', () => {
  it.each([
    ['Perfect', 1, 100],
    ['Great', 2, 85],
    ['Playable', 3, 70],
    ['Nothing', 8, 0],
    ['an unknown result', 99, 0],
  ])('should map %s (rank %i) to %i', (_, rank, score) => {
    expect(getPerformanceQualityScore(rank)).toBe(score)
  })

  it('should score every worse rank lower', () => {
    const scores = [1, 2, 3, 4, 5, 6, 7, 8].map(getPerformanceQualityScore)

    expect(scores).toEqual([...new Set(scores)].sort((a, b) => b - a))
  })
})

describe('Verification Boost', () => {
  it.each([
    ['nothing for an unverified report', false, 0, 0],
    ['10 for a verified developer as author', true, 0, 10],
    ['5 per developer verification', false, 1, 5],
    ['at most 10 for developer verifications', false, 5, 10],
    ['both for a verified author with verifications', true, 2, 20],
    ['at most 20 in total', true, 5, 20],
  ])('should add %s', (_, isVerifiedDeveloper, verificationCount, boost) => {
    const developerVerifications = verifications(verificationCount)
    expect(getVerificationBoost({ isVerifiedDeveloper, developerVerifications })).toBe(boost)
  })
})

describe('calculateListingScore', () => {
  const createMockListing = (
    performanceRank: number,
    successRate: number,
    isVerified: boolean = false,
    devVerifications: number = 0,
    voteCount: number = 10,
    trustScore: number = 0,
  ): ScoringListingWithMetadata => ({
    id: 'test-id',
    performanceId: performanceRank,
    performance: { id: performanceRank, rank: performanceRank, label: 'Test', description: null },
    successRate,
    voteCount,
    upvoteCount: voteCount > 0 ? Math.floor(voteCount * successRate) : 0,
    downvoteCount: voteCount > 0 ? voteCount - Math.floor(voteCount * successRate) : 0,
    author: { id: 'user-1', trustScore },
    isVerifiedDeveloper: isVerified,
    developerVerifications: verifications(devVerifications),
    createdAt: new Date(),
  })

  describe('Zero Votes Scenario', () => {
    it('should exclude listings with negative trust score', () => {
      const listing = createMockListing(1, 0, false, 0, 0, -10)
      expect(calculateListingScore(listing)).toBe(0)
    })

    it('should score Perfect listing with 0 votes at 100', () => {
      const listing = createMockListing(1, 0, false, 0, 0, 0)
      expect(calculateListingScore(listing)).toBe(100)
    })

    it('should add trust boost to zero-vote Perfect listings (capped at 100)', () => {
      const listing = createMockListing(1, 0, false, 0, 0, 50)
      // Perfect (100) + trust (5) + no verification (0) = 105, capped at 100
      expect(calculateListingScore(listing)).toBe(100)
    })

    it('should add trust boost to zero-vote Great listings', () => {
      const listing = createMockListing(2, 0, false, 0, 0, 50)
      expect(calculateListingScore(listing)).toBe(90)
    })

    it('preserves anonymous report performance without an account trust boost', () => {
      const listing = { ...createMockListing(2, 0, false, 0, 0, 50), author: null }

      expect(calculateListingScore(listing)).toBe(85)
    })

    it('should add verification boost to zero-vote listings', () => {
      const listing = createMockListing(2, 0, true, 0, 0, 0)
      expect(calculateListingScore(listing)).toBe(95)
    })

    it('should combine trust and verification for zero-vote listings', () => {
      const listing = createMockListing(2, 0, true, 0, 0, 50)
      expect(calculateListingScore(listing)).toBe(100)
    })

    it('should work for Poor performance with zero votes', () => {
      const listing = createMockListing(4, 0, false, 0, 0, 20)
      expect(calculateListingScore(listing)).toBe(42)
    })

    it('should cap score at 100 even with high boosts', () => {
      const listing = createMockListing(1, 0, true, 3, 0, 100)
      // Perfect (100) + trust (5, capped) + verification (20) = 125, capped at 100
      expect(calculateListingScore(listing)).toBe(100)
    })
  })

  it.each([
    ['Perfect', 1, 100],
    ['Playable', 3, 70],
    ['Nothing', 8, 0],
  ])('should give a %s report the same score with and without votes', (_, rank, expected) => {
    const scores = [
      createMockListing(rank, 0.5, false, 0, 0),
      createMockListing(rank, 0.95, false, 0, 1),
      createMockListing(rank, 0.05, false, 0, 1),
      createMockListing(rank, 0.95, false, 0, 100),
    ].map(calculateListingScore)

    expect(scores).toEqual([expected, expected, expected, expected])
  })

  it('should add the trust and verification boosts with votes too', () => {
    expect(calculateListingScore(createMockListing(3, 0.9, true, 0, 10, 50))).toBe(85)
  })
})

describe('Vote Weight Calculation', () => {
  const weight = (upvoteCount: number, downvoteCount: number) =>
    calculateVoteWeight({ upvoteCount, downvoteCount })

  it('should return 1 for 0 votes', () => {
    expect(weight(0, 0)).toBe(1)
  })

  it('should raise the weight with upvotes and lower it with downvotes', () => {
    const fromLeastToMost = [weight(0, 10), weight(0, 1), weight(0, 0), weight(1, 0), weight(10, 0)]
    expect(fromLeastToMost).toEqual([...fromLeastToMost].sort((a, b) => a - b))
    expect(new Set(fromLeastToMost).size).toBe(fromLeastToMost.length)
  })

  it('should count a report with as many upvotes as downvotes about like one without votes', () => {
    expect(weight(1, 1)).toBeCloseTo(1.08, 2)
  })

  it('should never ignore a report completely', () => {
    expect(weight(0, 1000)).toBeGreaterThan(0)
  })
})

describe('Recency Weight Calculation', () => {
  it('should lose 10% per 180 days', () => {
    const now = new Date('2026-12-01')
    const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000)

    expect(calculateRecencyWeight(now, now)).toBe(1)
    expect(calculateRecencyWeight(daysAgo(180), now)).toBeCloseTo(0.9, 5)
    expect(calculateRecencyWeight(daysAgo(360), now)).toBeCloseTo(0.81, 5)
  })
})

describe('Aggregate System Score', () => {
  it('should return 0 for empty listings array', () => {
    expect(aggregateSystemScore([])).toBe(0)
  })

  it('should return listing score for single listing', () => {
    expect(aggregateSystemScore([report(2)])).toBe(85)
  })

  it('should go up when the best report gets an upvote and down when it gets a downvote', () => {
    const others = [report(2), report(2), report(2)]
    const scoreWith = (upvoteCount: number, downvoteCount: number) =>
      aggregateSystemScore([report(1, { upvoteCount, downvoteCount }), ...others])

    expect(scoreWith(20, 0)).toBeGreaterThan(scoreWith(0, 0))
    expect(scoreWith(0, 20)).toBeLessThan(scoreWith(0, 0))
  })

  it('should not let the age of a report change the score', () => {
    const old = report(1, { createdAt: new Date('2000-01-01') })

    expect(aggregateSystemScore([old, report(2)])).toBe(
      aggregateSystemScore([report(1), report(2)]),
    )
  })
})

describe('Confidence Level Calculation', () => {
  it('should return low confidence for insufficient data', () => {
    expect(calculateConfidenceLevel(1, 0)).toBe('low')
    expect(calculateConfidenceLevel(2, 4)).toBe('low')
    expect(calculateConfidenceLevel(3, 3)).toBe('low')
  })

  it('should return medium confidence for moderate data', () => {
    expect(calculateConfidenceLevel(3, 5)).toBe('medium')
    expect(calculateConfidenceLevel(5, 10)).toBe('medium')
    expect(calculateConfidenceLevel(9, 19)).toBe('medium')
  })

  it('should return high confidence for substantial data', () => {
    expect(calculateConfidenceLevel(10, 20)).toBe('high')
    expect(calculateConfidenceLevel(20, 50)).toBe('high')
    expect(calculateConfidenceLevel(100, 200)).toBe('high')
  })

  it('should require both thresholds for higher confidence', () => {
    expect(calculateConfidenceLevel(10, 5)).toBe('medium')
    expect(calculateConfidenceLevel(2, 30)).toBe('low')
  })
})

describe('Aggregate by Emulator', () => {
  it('should return empty array for no listings', () => {
    expect(aggregateByEmulator([])).toEqual([])
  })

  it('should aggregate single emulator', () => {
    const listings = [report(1), report(2)]

    const result = aggregateByEmulator(listings)

    expect(result).toHaveLength(1)
    expect(result[0]?.emulatorId).toBe('emulator-1')
    expect(result[0]?.listings).toHaveLength(2)
    expect(result[0]?.avgCompatibilityScore).toBe(93)
  })

  it('should sort emulators by score descending', () => {
    const listings = [
      report(3, { emulator: { id: 'emu-1', name: 'Good Emulator', logo: null } }),
      report(1, { emulator: { id: 'emu-2', name: 'Better Emulator', logo: null } }),
    ]

    const result = aggregateByEmulator(listings)

    expect(result).toHaveLength(2)
    expect(result[0]?.emulatorId).toBe('emu-2')
    expect(result[1]?.emulatorId).toBe('emu-1')
  })

  it('should calculate metrics correctly', () => {
    const listings = [
      report(1, { successRate: 0.9, isVerifiedDeveloper: true }),
      report(2, { successRate: 0.8, developerVerifications: verifications(1) }),
      report(3, { successRate: 0.7 }),
    ]

    const result = aggregateByEmulator(listings)

    expect(result[0]?.avgPerformanceRank).toBeCloseTo(2.0, 1)
    expect(result[0]?.avgSuccessRate).toBeCloseTo(0.8, 1)
    expect(result[0]?.developerVerifiedCount).toBe(1)
    expect(result[0]?.authoredByDeveloperCount).toBe(1)
  })

  it('should leave reports without votes out of the average success rate', () => {
    const voted = report(1, { successRate: 0.9 })
    const unvoted = report(1, { successRate: 0, voteCount: 0 })

    expect(aggregateByEmulator([voted, unvoted])[0]?.avgSuccessRate).toBe(0.9)
    expect(aggregateBySystem([voted, unvoted])[0]?.avgSuccessRate).toBe(0.9)
    expect(aggregateByEmulator([unvoted])[0]?.avgSuccessRate).toBeNull()
  })
})

describe('Aggregate by System', () => {
  it('should return empty array for no listings', () => {
    expect(aggregateBySystem([])).toEqual([])
  })

  it('should aggregate single system', () => {
    const listings = [
      report(1, { game: gameOf('system-1', 'game-1') }),
      report(2, { game: gameOf('system-1', 'game-2') }),
    ]

    const result = aggregateBySystem(listings)

    expect(result).toHaveLength(1)
    expect(result[0]?.systemId).toBe('system-1')
    expect(result[0]?.uniqueGames.size).toBe(2)
    expect(result[0]?.listings).toHaveLength(2)
  })

  it('should add up the votes of all reports', () => {
    const listings = [7, 5, 0].map((voteCount) => report(1, { voteCount }))

    expect(aggregateBySystem(listings)[0]?.totalVotes).toBe(12)
  })

  it('should count unique games correctly', () => {
    const listings = [
      report(1, { game: gameOf('system-1', 'game-1') }),
      report(2, { game: gameOf('system-1', 'game-1') }),
      report(1, { game: gameOf('system-1', 'game-2') }),
    ]

    const result = aggregateBySystem(listings)

    expect(result[0]?.uniqueGames.size).toBe(2)
    expect(result[0]?.listings).toHaveLength(3)
  })

  it('should track last updated timestamp', () => {
    const old = new Date('2025-01-01')
    const recent = new Date('2025-11-13')

    const listings: ScoringListingWithMetadata[] = [
      report(1, { game: gameOf('system-1', 'game-1'), createdAt: old }),
      report(1, { game: gameOf('system-1', 'game-2'), createdAt: recent }),
    ]

    const result = aggregateBySystem(listings)

    expect(result[0]?.lastUpdated).toEqual(recent)
  })

  it('should sort systems by compatibility score descending', () => {
    const listings = [
      report(3, { game: gameOf('system-1', 'game-1') }),
      report(1, { game: gameOf('system-2', 'game-2') }),
    ]

    const result = aggregateBySystem(listings)

    expect(result).toHaveLength(2)
    expect(result[0]?.systemId).toBe('system-2')
  })

  it('should include emulator breakdown', () => {
    const listings = [report(1, { game: gameOf('system-1', 'game-1') })]

    const result = aggregateBySystem(listings)

    expect(result[0]?.emulatorBreakdown).toMatchObject([{ listings }])
  })
})
