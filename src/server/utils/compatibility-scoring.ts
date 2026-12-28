import { type Severity } from '@/schemas/common'
import type {
  PerformanceScale,
  ListingDeveloperVerification,
  Game,
  System,
  Emulator,
} from '@orm/client'

export const MINIMUM_DEVICE_LISTINGS = 5

interface ScoringListing {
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

// TODO(EMU-149): settle these weights.
const SCORING_CONFIG = {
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
    offset: 10, // Prevents log(0).
    /** Counted with the real votes, so that one vote does not decide alone. */
    assumedUpvotes: 1,
    assumedDownvotes: 1,
  },
  recencyWeight: {
    halfLifeDays: 180,
    decayRate: 0.9,
  },
} as const

const PERFORMANCE_RANK_TO_QUALITY: Record<number, number> = {
  1: 100, // Perfect
  2: 85, // Great
  3: 70, // Playable
  4: 40, // Poor
  5: 30, // Ingame
  6: 15, // Intro
  7: 5, // Loadable
  8: 0, // Nothing
}

export interface ConfidenceThresholds {
  lowToMedium: { listings: number; votes: number }
  mediumToHigh: { listings: number; votes: number }
}

const DEFAULT_CONFIDENCE_THRESHOLDS: ConfidenceThresholds = {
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

export function calculateTrustBoost(userTrustScore: number): number {
  if (userTrustScore <= 0) return 0

  const config = SCORING_CONFIG.trust

  return Math.min(config.maxBoost, userTrustScore * config.multiplier)
}

/** The result the author reported. Votes do not change it: they decide how much the report counts. */
export function calculateListingScore(listing: ScoringListingWithMetadata): number {
  const userTrustScore = listing.author?.trustScore ?? 0
  if (userTrustScore < 0) {
    return 0
  }

  const score =
    getPerformanceQualityScore(listing.performance.rank) +
    getVerificationBoost(listing) +
    calculateTrustBoost(userTrustScore)

  return Math.round(Math.min(100, score))
}

export interface AggregationWeights {
  voteCount: number
  recency: number
}

const DEFAULT_AGGREGATION_WEIGHTS: AggregationWeights = {
  voteCount: 1.0,
  recency: 0.0,
}

type VoteCounts = Pick<ScoringListing, 'upvoteCount' | 'downvoteCount'>

/** 1 without votes. Upvotes raise it and downvotes lower it, the more of them the further. */
export function calculateVoteWeight({ upvoteCount, downvoteCount }: VoteCounts): number {
  const { offset, logBase, assumedUpvotes, assumedDownvotes } = SCORING_CONFIG.voteWeight
  const votes = upvoteCount + downvoteCount
  const assumedVotes = assumedUpvotes + assumedDownvotes

  const upvoteShare = (upvoteCount + assumedUpvotes) / (votes + assumedVotes)
  const shareWithoutVotes = assumedUpvotes / assumedVotes
  const evidence = Math.log(votes + offset) / Math.log(logBase)

  return (evidence * upvoteShare) / shareWithoutVotes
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

    const voteWeight = calculateVoteWeight(listing)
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
    const emulatorListings = emulatorMap.get(emulatorId)
    if (emulatorListings) emulatorListings.push(listing)
    else emulatorMap.set(emulatorId, [listing])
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
  const systemMap = new Map<
    string,
    { system: System; uniqueGames: Set<string>; listings: ScoringListingWithMetadata[] }
  >()

  for (const listing of listings) {
    if (!listing.game?.system) continue

    const system = listing.game.system
    const group = systemMap.get(system.id) ?? { system, uniqueGames: new Set(), listings: [] }
    group.uniqueGames.add(listing.game.id)
    group.listings.push(listing)
    systemMap.set(system.id, group)
  }

  const results: SystemScoring[] = []

  for (const [systemId, group] of systemMap.entries()) {
    const { system, uniqueGames, listings: systemListings } = group
    const compatibilityScore = aggregateSystemScore(systemListings)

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
      systemListings[0].createdAt,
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
