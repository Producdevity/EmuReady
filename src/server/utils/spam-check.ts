import {
  getRequestIp,
  isTurnstileConfigured,
  verifyTurnstileToken,
} from '@/features/human-verification/server/providers/turnstile'
import { HUMAN_VERIFICATION_TOKEN_MAX_LENGTH } from '@/features/human-verification/shared/constants'
import { AppError } from '@/lib/errors'
import { SpamDetectionService, type SpamEntityType } from '@/server/utils/spamDetection'
import { type PrismaClient } from '@orm/client'

type SpamDecision = 'block' | 'challenge'

interface SpamCheckInput {
  userId: string
  content: string
  entityType: SpamEntityType
  challengeMode?: 'block' | 'challenge'
  enableRateLimiting?: boolean
  enableDuplicateDetection?: boolean
  humanVerificationToken?: string | null
  headers?: Headers
}

export class SpamCheckService {
  constructor(private readonly prisma: PrismaClient) {}

  async check(input: SpamCheckInput): Promise<void> {
    const detector = new SpamDetectionService(this.prisma, {
      enableRateLimiting: input.enableRateLimiting ?? process.env.DISABLE_RATE_LIMIT !== 'true',
      enableDuplicateDetection: input.enableDuplicateDetection ?? true,
    })
    const result = await detector.detectSpam({
      userId: input.userId,
      content: input.content,
      entityType: input.entityType,
    })

    if (!result.isSpam) return

    if (result.method === 'rate_limiting') {
      throw AppError.tooManyRequests(result.reason)
    }

    const decision = getSpamDecision(result.confidence)
    if (input.challengeMode === 'challenge' && decision === 'challenge') {
      await enforceHumanVerification(input.humanVerificationToken, input.headers)
      return
    }

    throw AppError.badRequest(
      `Spam detected: ${result.reason || 'Your content appears to be spam. Please review our community guidelines.'}`,
    )
  }
}

function getSpamDecision(confidence: number): SpamDecision {
  return confidence >= 0.95 ? 'block' : 'challenge'
}

async function enforceHumanVerification(
  token: string | null | undefined,
  headers: Headers | undefined,
): Promise<void> {
  if (!isTurnstileConfigured()) AppError.humanVerificationUnavailable()

  if (!token) AppError.humanVerificationRequired()

  if (token.length > HUMAN_VERIFICATION_TOKEN_MAX_LENGTH) {
    AppError.humanVerificationFailed()
  }

  const result = await verifyTurnstileToken({
    token,
    remoteIp: getRequestIp(headers),
  })

  if (!result.success) AppError.humanVerificationFailed()
}
