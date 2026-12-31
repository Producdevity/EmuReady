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
  it('should map rank 1 (Perfect) to 100', () => {
    expect(getPerformanceQualityScore(1)).toBe(100)
  })

  it('should map rank 2 (Great) to 85', () => {
    expect(getPerformanceQualityScore(2)).toBe(85)
  })

  it('should map rank 3 (Playable) to 70', () => {
    expect(getPerformanceQualityScore(3)).toBe(70)
  })

  it('should map rank 8 (Nothing) to 0', () => {
    expect(getPerformanceQualityScore(8)).toBe(0)
  })

  it('should score every worse rank lower', () => {
    const scores = [1, 2, 3, 4, 5, 6, 7, 8].map(getPerformanceQualityScore)

    expect(scores).toEqual([...new Set(scores)].sort((a, b) => b - a))
  })

  it('should return 0 for unknown ranks', () => {
    expect(getPerformanceQualityScore(99)).toBe(0)
  })
})

describe('Verification Boost', () => {
  it('should return 0 for unverified listings', () => {
    const listing: Pick<
      ScoringListingWithMetadata,
      'isVerifiedDeveloper' | 'developerVerifications'
    > = {
      isVerifiedDeveloper: false,
      developerVerifications: [],
    }
    expect(getVerificationBoost(listing)).toBe(0)
  })

  it('should give +10 for verified developer author', () => {
    const listing: Pick<
      ScoringListingWithMetadata,
      'isVerifiedDeveloper' | 'developerVerifications'
    > = {
      isVerifiedDeveloper: true,
      developerVerifications: [],
    }
    expect(getVerificationBoost(listing)).toBe(10)
  })

  it('should give +5 per explicit developer verification', () => {
    const listing: Pick<
      ScoringListingWithMetadata,
      'isVerifiedDeveloper' | 'developerVerifications'
    > = {
      isVerifiedDeveloper: false,
      developerVerifications: verifications(2),
    }
    expect(getVerificationBoost(listing)).toBe(10)
  })

  it('should cap explicit verifications at +10', () => {
    const listing: Pick<
      ScoringListingWithMetadata,
      'isVerifiedDeveloper' | 'developerVerifications'
    > = {
      isVerifiedDeveloper: false,
      developerVerifications: verifications(5),
    }
    expect(getVerificationBoost(listing)).toBe(10)
  })

  it('should combine author and explicit verifications (max +20)', () => {
    const listing: Pick<
      ScoringListingWithMetadata,
      'isVerifiedDeveloper' | 'developerVerifications'
    > = {
      isVerifiedDeveloper: true,
      developerVerifications: verifications(2),
    }
    expect(getVerificationBoost(listing)).toBe(20)
  })

  it('should cap total boost at +20', () => {
    const listing: Pick<
      ScoringListingWithMetadata,
      'isVerifiedDeveloper' | 'developerVerifications'
    > = {
      isVerifiedDeveloper: true,
      developerVerifications: verifications(5),
    }
    expect(getVerificationBoost(listing)).toBe(20)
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
  it('should return 1.0 for brand new listings', () => {
    const now = new Date()
    expect(calculateRecencyWeight(now, now)).toBe(1.0)
  })

  it('should decrease weight with age', () => {
    const now = new Date()
    const old180Days = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000)
    const old360Days = new Date(now.getTime() - 360 * 24 * 60 * 60 * 1000)

    const weight0 = calculateRecencyWeight(now, now)
    const weight180 = calculateRecencyWeight(old180Days, now)
    const weight360 = calculateRecencyWeight(old360Days, now)

    expect(weight180).toBeLessThan(weight0)
    expect(weight360).toBeLessThan(weight180)
  })

  it('should use exponential decay (10% per 180 days)', () => {
    const now = new Date()
    const old180 = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000)

    expect(calculateRecencyWeight(old180, now)).toBeCloseTo(0.9, 2)
  })
})

describe('Aggregate System Score', () => {
  const createMockListings = (count: number, score: number, votes: number) => {
    return Array(count)
      .fill(null)
      .map(
        (_, i) =>
          ({
            id: `listing-${i}`,
            performanceId: 2,
            performance: { id: 2, rank: 2, label: 'Great', description: null },
            successRate: score / 100,
            voteCount: votes,
            upvoteCount: votes,
            downvoteCount: 0,
            isVerifiedDeveloper: false,
            developerVerifications: [],
            createdAt: new Date(),
          }) as ScoringListingWithMetadata,
      )
  }

  it('should return 0 for empty listings array', () => {
    expect(aggregateSystemScore([])).toBe(0)
  })

  it('should return listing score for single listing', () => {
    expect(aggregateSystemScore(createMockListings(1, 85, 10))).toBe(85)
  })

  it('should weight by vote count (more votes = more influence)', () => {
    const highVoteListing: ScoringListingWithMetadata = {
      id: '1',
      performanceId: 1,
      performance: { id: 1, rank: 1, label: 'Perfect', description: null },
      successRate: 0.95,
      voteCount: 100,
      upvoteCount: 95,
      downvoteCount: 5,
      isVerifiedDeveloper: false,
      developerVerifications: [],
      createdAt: new Date(),
    }

    const lowVoteListing: ScoringListingWithMetadata = {
      id: '2',
      performanceId: 8,
      performance: { id: 8, rank: 8, label: 'Nothing', description: null },
      successRate: 0.1,
      voteCount: 1,
      upvoteCount: 0,
      downvoteCount: 1,
      isVerifiedDeveloper: false,
      developerVerifications: [],
      createdAt: new Date(),
    }

    const aggregated = aggregateSystemScore([highVoteListing, lowVoteListing])

    const highScore = calculateListingScore(highVoteListing)
    const lowScore = calculateListingScore(lowVoteListing)

    expect(aggregated).toBeGreaterThan((highScore + lowScore) / 2)
  })

  it('should go up when the best report gets an upvote and down when it gets a downvote', () => {
    const [report] = createMockListings(1, 95, 0)
    const best = { ...report!, performance: { ...report!.performance, rank: 1 } }
    const others = createMockListings(3, 50, 0)
    const scoreWith = (upvoteCount: number, downvoteCount: number) =>
      aggregateSystemScore([{ ...best, upvoteCount, downvoteCount }, ...others])

    expect(scoreWith(20, 0)).toBeGreaterThan(scoreWith(0, 0))
    expect(scoreWith(0, 20)).toBeLessThan(scoreWith(0, 0))
  })

  it('should not let the age of a report change the score', () => {
    const [recent] = createMockListings(1, 85, 0)
    const perfect = { ...recent!, performance: { ...recent!.performance, rank: 1 } }
    const old = { ...perfect, createdAt: new Date('2000-01-01') }

    expect(aggregateSystemScore([old, recent!])).toBe(aggregateSystemScore([perfect, recent!]))
  })

  it('should handle identical listings', () => {
    const listings = createMockListings(5, 70, 10)
    const aggregated = aggregateSystemScore(listings)
    const single = calculateListingScore(listings[0]!)

    expect(aggregated).toBeCloseTo(single, 0)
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
  const mockEmulator = {
    id: 'emulator-1',
    name: 'Skyline',
    logo: 'skyline',
  }

  const mockSystem = {
    id: 'system-1',
    name: 'Nintendo Switch',
    key: 'nintendo_switch',
    tgdbPlatformId: null,
  }

  const createListingWithEmulator = (
    emulatorId: string,
    performanceRank: number,
    successRate: number,
  ): ScoringListingWithMetadata => ({
    id: `listing-${emulatorId}-${performanceRank}`,
    performanceId: performanceRank,
    performance: { id: performanceRank, rank: performanceRank, label: 'Test', description: null },
    successRate,
    voteCount: 10,
    upvoteCount: 8,
    downvoteCount: 2,
    emulator: mockEmulator,
    game: {
      id: 'game-1',
      title: 'Test Game',
      normalizedTitle: 'test game',
      searchTitle: null,
      systemId: 'system-1',
      system: mockSystem,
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
    },
    isVerifiedDeveloper: false,
    developerVerifications: [],
    createdAt: new Date(),
  })

  it('should return empty array for no listings', () => {
    expect(aggregateByEmulator([])).toEqual([])
  })

  it('should aggregate single emulator', () => {
    const listings = [
      createListingWithEmulator('emu-1', 1, 0.9),
      createListingWithEmulator('emu-1', 2, 0.8),
    ]

    const result = aggregateByEmulator(listings)

    expect(result).toHaveLength(1)
    expect(result[0]?.emulatorId).toBe('emulator-1')
    expect(result[0]?.listings).toHaveLength(2)
    expect(result[0]?.avgCompatibilityScore).toBe(93)
  })

  it('should sort emulators by score descending', () => {
    const emulator1 = { id: 'emu-1', name: 'Good Emulator', logo: null }
    const emulator2 = { id: 'emu-2', name: 'Better Emulator', logo: null }

    const listings: ScoringListingWithMetadata[] = [
      {
        ...createListingWithEmulator('emu-1', 3, 0.7),
        emulator: emulator1,
      },
      {
        ...createListingWithEmulator('emu-2', 1, 0.95),
        emulator: emulator2,
      },
    ]

    const result = aggregateByEmulator(listings)

    expect(result).toHaveLength(2)
    expect(result[0]?.emulatorId).toBe('emu-2')
    expect(result[1]?.emulatorId).toBe('emu-1')
  })

  it('should calculate metrics correctly', () => {
    const listings = [
      { ...createListingWithEmulator('emu-1', 1, 0.9), isVerifiedDeveloper: true },
      {
        ...createListingWithEmulator('emu-1', 2, 0.8),
        developerVerifications: verifications(1),
      },
      createListingWithEmulator('emu-1', 3, 0.7),
    ]

    const result = aggregateByEmulator(listings)

    expect(result[0]?.avgPerformanceRank).toBeCloseTo(2.0, 1)
    expect(result[0]?.avgSuccessRate).toBeCloseTo(0.8, 1)
    expect(result[0]?.developerVerifiedCount).toBe(1)
    expect(result[0]?.authoredByDeveloperCount).toBe(1)
  })

  it('should leave reports without votes out of the average success rate', () => {
    const voted = createListingWithEmulator('emu-1', 1, 0.9)
    const unvoted = { ...createListingWithEmulator('emu-1', 1, 0), voteCount: 0 }

    expect(aggregateByEmulator([voted, unvoted])[0]?.avgSuccessRate).toBe(0.9)
    expect(aggregateBySystem([voted, unvoted])[0]?.avgSuccessRate).toBe(0.9)
    expect(aggregateByEmulator([unvoted])[0]?.avgSuccessRate).toBeNull()
  })
})

describe('Aggregate by System', () => {
  const mockSystem1 = {
    id: 'system-1',
    name: 'Nintendo Switch',
    key: 'nintendo_switch',
    tgdbPlatformId: null,
  }

  const mockSystem2 = {
    id: 'system-2',
    name: 'PlayStation 3',
    key: 'playstation_3',
    tgdbPlatformId: null,
  }

  const createListingWithSystem = (
    systemId: string,
    gameId: string,
    performanceRank: number,
  ): ScoringListingWithMetadata => ({
    id: `listing-${systemId}-${gameId}`,
    performanceId: performanceRank,
    performance: { id: performanceRank, rank: performanceRank, label: 'Test', description: null },
    successRate: 0.8,
    voteCount: 10,
    upvoteCount: 8,
    downvoteCount: 2,
    emulator: { id: 'emu-1', name: 'Emulator', logo: null },
    game: {
      id: gameId,
      title: 'Game',
      normalizedTitle: 'game',
      searchTitle: null,
      systemId,
      system: systemId === 'system-1' ? mockSystem1 : mockSystem2,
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
    },
    isVerifiedDeveloper: false,
    developerVerifications: [],
    createdAt: new Date(),
  })

  it('should return empty array for no listings', () => {
    expect(aggregateBySystem([])).toEqual([])
  })

  it('should aggregate single system', () => {
    const listings = [
      createListingWithSystem('system-1', 'game-1', 1),
      createListingWithSystem('system-1', 'game-2', 2),
    ]

    const result = aggregateBySystem(listings)

    expect(result).toHaveLength(1)
    expect(result[0]?.systemId).toBe('system-1')
    expect(result[0]?.uniqueGames.size).toBe(2)
    expect(result[0]?.listings).toHaveLength(2)
  })

  it('should add up the votes of all reports', () => {
    const report = createListingWithSystem('system-1', 'game-1', 1)
    const listings = [
      { ...report, voteCount: 7 },
      { ...report, voteCount: 5 },
      { ...report, voteCount: 0 },
    ]

    expect(aggregateBySystem(listings)[0]?.totalVotes).toBe(12)
  })

  it('should count unique games correctly', () => {
    const listings = [
      createListingWithSystem('system-1', 'game-1', 1),
      createListingWithSystem('system-1', 'game-1', 2),
      createListingWithSystem('system-1', 'game-2', 1),
    ]

    const result = aggregateBySystem(listings)

    expect(result[0]?.uniqueGames.size).toBe(2)
    expect(result[0]?.listings).toHaveLength(3)
  })

  it('should track last updated timestamp', () => {
    const old = new Date('2025-01-01')
    const recent = new Date('2025-11-13')

    const listings: ScoringListingWithMetadata[] = [
      { ...createListingWithSystem('system-1', 'game-1', 1), createdAt: old },
      { ...createListingWithSystem('system-1', 'game-2', 1), createdAt: recent },
    ]

    const result = aggregateBySystem(listings)

    expect(result[0]?.lastUpdated).toEqual(recent)
  })

  it('should sort systems by compatibility score descending', () => {
    const listings = [
      createListingWithSystem('system-1', 'game-1', 3),
      createListingWithSystem('system-2', 'game-2', 1),
    ]

    const result = aggregateBySystem(listings)

    expect(result).toHaveLength(2)
    expect(result[0]?.systemId).toBe('system-2')
  })

  it('should include emulator breakdown', () => {
    const listings = [createListingWithSystem('system-1', 'game-1', 1)]

    const result = aggregateBySystem(listings)

    expect(result[0]?.emulatorBreakdown).toMatchObject([{ listings }])
  })
})
