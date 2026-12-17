import { type Severity } from '@/schemas/common'
import type {
  PerformanceScale,
  ListingDeveloperVerification,
  Game,
  System,
  Emulator,
} from '@orm/client'

export const MINIMUM_DEVICE_LISTINGS = 5

export interface ScoringListing {
  id: string
  performanceId: number
  successRate: number
  voteCount: number
  upvoteCount: number
  downvoteCount: number
  performance: PerformanceScale
  developerVerifications?: ListingDeveloperVerification[]
  author?: {
    id: string
    trustScore: number
  } | null
  emulator?: {
    id: string
    name: string
    logo: string | null
  }
  game?: Game & { system: System }
  createdAt: Date
}

export interface ScoringListingWithMetadata extends ScoringListing {
  isVerifiedDeveloper: boolean
}

export interface ScoreWeights {
  performance: number
  voteConfidence: number
  developerVerification: number
}

/** Must sum to 1.0. */
export const DEFAULT_SCORE_WEIGHTS: ScoreWeights = {
  performance: 0.5,
  voteConfidence: 0.3,
  developerVerification: 0.2,
}

/**
 * Scoring configuration (wip, still doesn't feel right)
 */
export const SCORING_CONFIG = {
  verification: {
    authorIsVerifiedDeveloper: 10,
    perExplicitVerification: 5,
    maxFromVerifications: 10,
    totalCap: 20,
  },
  trust: {
    // TODO(EMU-149): check this cap against current trust scores.
    maxBoost: 5,
    multiplier: 0.1,
  },
  voteWeight: {
    logBase: 10,
    offset: 10, // Offset added to vote count before log (prevents log(0))
  },
  recencyWeight: {
    halfLifeDays: 180,
    decayRate: 0.9,
  },
} as const

export const PERFORMANCE_RANK_TO_QUALITY: Record<number, number> = {
  1: 100, // Perfect - Plays perfectly
  2: 85, // Great - Very few non-game-breaking issues
  3: 70, // Playable - Minor issues or frame drops
  4: 40, // Poor - FPS in single digits
  5: 30, // Ingame - Major issues
  6: 15, // Intro - Doesn't play past intro/menu
  7: 5, // Loadable - Loads but doesn't play
  8: 0, // Nothing - Doesn't work at all
}

export interface ConfidenceThresholds {
  lowToMedium: { listings: number; votes: number }
  mediumToHigh: { listings: number; votes: number }
}

export const DEFAULT_CONFIDENCE_THRESHOLDS: ConfidenceThresholds = {
  lowToMedium: { listings: 3, votes: 5 },
  mediumToHigh: { listings: 10, votes: 20 },
}

export function getPerformanceQualityScore(performanceRank: number): number {
  return PERFORMANCE_RANK_TO_QUALITY[performanceRank] ?? 0
}

export function getVerificationBoost(
  listing: Pick<ScoringListingWithMetadata, 'isVerifiedDeveloper' | 'developerVerifications'>,
): number {
  const config = SCORING_CONFIG.verification
  let boost = 0

  if (listing.isVerifiedDeveloper) {
    boost += config.authorIsVerifiedDeveloper
  }

  const verificationCount = listing.developerVerifications?.length ?? 0
  if (verificationCount > 0) {
    boost += Math.min(
      verificationCount * config.perExplicitVerification,
      config.maxFromVerifications,
    )
  }

  return Math.min(boost, config.totalCap)
}

/** Never negative: callers exclude authors with a negative trust score. */
export function calculateTrustBoost(userTrustScore: number): number {
  if (userTrustScore <= 0) return 0

  const config = SCORING_CONFIG.trust

  return Math.min(config.maxBoost, userTrustScore * config.multiplier)
}

export function calculateListingScore(
  listing: ScoringListingWithMetadata,
  weights: ScoreWeights = DEFAULT_SCORE_WEIGHTS,
): number {
  const userTrustScore = listing.author?.trustScore ?? 0
  if (userTrustScore < 0) {
    return 0
  }

  const performanceScore = getPerformanceQualityScore(listing.performance.rank)

  const verificationBoost = getVerificationBoost(listing)

  if (listing.voteCount === 0) {
    const trustBoost = calculateTrustBoost(userTrustScore)
    const finalScore = Math.min(100, performanceScore + verificationBoost + trustBoost)
    return Math.round(finalScore)
  }

  const voteConfidence = listing.successRate * 100

  const baseScore = performanceScore * weights.performance + voteConfidence * weights.voteConfidence

  const finalScore = Math.min(100, baseScore + verificationBoost)

  return Math.round(finalScore)
}

export interface AggregationWeights {
  voteCount: number
  recency: number
}

export const DEFAULT_AGGREGATION_WEIGHTS: AggregationWeights = {
  voteCount: 1.0,
  recency: 0.0,
}

export function calculateVoteWeight(voteCount: number): number {
  const config = SCORING_CONFIG.voteWeight

  return Math.log(voteCount + config.offset) / Math.log(config.logBase)
}

export function calculateRecencyWeight(createdAt: Date, now: Date = new Date()): number {
  const config = SCORING_CONFIG.recencyWeight
  const ageInDays = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24)

  return Math.pow(config.decayRate, ageInDays / config.halfLifeDays)
}

export function aggregateSystemScore(
  listings: ScoringListingWithMetadata[],
  weights: AggregationWeights = DEFAULT_AGGREGATION_WEIGHTS,
): number {
  if (listings.length === 0) {
    return 0
  }

  let totalWeightedScore = 0
  let totalWeight = 0

  const now = new Date()

  for (const listing of listings) {
    const listingScore = calculateListingScore(listing)

    const voteWeight = calculateVoteWeight(listing.voteCount)
    const recencyWeight = calculateRecencyWeight(listing.createdAt, now)

    const compositeWeight = voteWeight * weights.voteCount + recencyWeight * weights.recency

    totalWeightedScore += listingScore * compositeWeight
    totalWeight += compositeWeight
  }

  const averageScore = totalWeightedScore / totalWeight
  return Math.round(averageScore)
}

export function calculateConfidenceLevel(
  listingCount: number,
  totalVotes: number,
  thresholds: ConfidenceThresholds = DEFAULT_CONFIDENCE_THRESHOLDS,
): Severity {
  if (
    listingCount >= thresholds.mediumToHigh.listings &&
    totalVotes >= thresholds.mediumToHigh.votes
  ) {
    return 'high'
  }

  if (
    listingCount >= thresholds.lowToMedium.listings &&
    totalVotes >= thresholds.lowToMedium.votes
  ) {
    return 'medium'
  }

  return 'low'
}

export interface EmulatorScoring {
  emulatorId: string
  emulator: Pick<Emulator, 'id' | 'name' | 'logo'>
  listings: ScoringListingWithMetadata[]
  avgCompatibilityScore: number
  avgPerformanceRank: number
  avgSuccessRate: number | null
  developerVerifiedCount: number
  authoredByDeveloperCount: number
}

export function aggregateByEmulator(listings: ScoringListingWithMetadata[]): EmulatorScoring[] {
  const emulatorMap = new Map<string, ScoringListingWithMetadata[]>()

  for (const listing of listings) {
    if (!listing.emulator) continue

    const emulatorId = listing.emulator.id
    if (!emulatorMap.has(emulatorId)) {
      emulatorMap.set(emulatorId, [])
    }
    emulatorMap.get(emulatorId)!.push(listing)
  }

  const results: EmulatorScoring[] = []

  for (const [emulatorId, emulatorListings] of emulatorMap.entries()) {
    const firstListing = emulatorListings[0]
    if (!firstListing?.emulator) continue
    const emulator = firstListing.emulator

    const avgCompatibilityScore = aggregateSystemScore(emulatorListings)

    const avgPerformanceRank =
      emulatorListings.reduce((sum, l) => sum + l.performance.rank, 0) / emulatorListings.length

    const listingsWithVotes = emulatorListings.filter((l) => l.voteCount > 0)
    const avgSuccessRate =
      listingsWithVotes.length > 0
        ? listingsWithVotes.reduce((sum, l) => sum + l.successRate, 0) / listingsWithVotes.length
        : null

    const developerVerifiedCount = emulatorListings.filter(
      (l) => (l.developerVerifications?.length ?? 0) > 0,
    ).length

    const authoredByDeveloperCount = emulatorListings.filter((l) => l.isVerifiedDeveloper).length

    results.push({
      emulatorId,
      emulator,
      listings: emulatorListings,
      avgCompatibilityScore,
      avgPerformanceRank,
      avgSuccessRate,
      developerVerifiedCount,
      authoredByDeveloperCount,
    })
  }

  return results.sort((a, b) => b.avgCompatibilityScore - a.avgCompatibilityScore)
}

export interface SystemScoring {
  systemId: string
  system: System
  listings: ScoringListingWithMetadata[]
  uniqueGames: Set<string>
  compatibilityScore: number
  avgPerformanceRank: number
  avgSuccessRate: number | null
  developerVerifiedCount: number
  authoredByDeveloperCount: number
  totalVotes: number
  lastUpdated: Date
  emulatorBreakdown: EmulatorScoring[]
}

export function aggregateBySystem(listings: ScoringListingWithMetadata[]): SystemScoring[] {
  const systemMap = new Map<string, ScoringListingWithMetadata[]>()

  for (const listing of listings) {
    if (!listing.game?.system) continue

    const systemId = listing.game.system.id
    if (!systemMap.has(systemId)) {
      systemMap.set(systemId, [])
    }
    systemMap.get(systemId)!.push(listing)
  }

  const results: SystemScoring[] = []

  for (const [systemId, systemListings] of systemMap.entries()) {
    const system = systemListings[0]?.game?.system
    if (!system) continue

    const compatibilityScore = aggregateSystemScore(systemListings)

    const uniqueGames = new Set(systemListings.map((l) => l.game!.id))

    const avgPerformanceRank =
      systemListings.reduce((sum, l) => sum + l.performance.rank, 0) / systemListings.length

    const totalVotes = systemListings.reduce((sum, l) => sum + l.voteCount, 0)
    const listingsWithVotes = systemListings.filter((l) => l.voteCount > 0)
    const avgSuccessRate =
      listingsWithVotes.length > 0
        ? listingsWithVotes.reduce((sum, l) => sum + l.successRate, 0) / listingsWithVotes.length
        : null

    const developerVerifiedCount = systemListings.filter(
      (l) => (l.developerVerifications?.length ?? 0) > 0,
    ).length

    const authoredByDeveloperCount = systemListings.filter((l) => l.isVerifiedDeveloper).length

    const lastUpdated = systemListings.reduce(
      (latest, l) => (l.createdAt > latest ? l.createdAt : latest),
      systemListings[0]!.createdAt,
    )

    const emulatorBreakdown = aggregateByEmulator(systemListings)

    results.push({
      systemId,
      system,
      listings: systemListings,
      uniqueGames,
      compatibilityScore,
      avgPerformanceRank,
      avgSuccessRate,
      developerVerifiedCount,
      authoredByDeveloperCount,
      totalVotes,
      lastUpdated,
      emulatorBreakdown,
    })
  }

  return results.sort((a, b) => b.compatibilityScore - a.compatibilityScore)
}
