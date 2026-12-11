import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Role, type PrismaClient } from '@orm/client'
import { SpamDetectionService } from './spamDetection'

const mockPrisma = {
  user: {
    findUnique: vi.fn(),
  },
  listing: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
  pcListing: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
  comment: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
  pcListingComment: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
  game: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
}

function mockCleanRecentActivity() {
  mockPrisma.user.findUnique.mockResolvedValue({
    createdAt: new Date(),
    role: Role.USER,
    trustScore: 0,
  })
  mockPrisma.listing.count.mockResolvedValue(0)
  mockPrisma.pcListing.count.mockResolvedValue(0)
  mockPrisma.comment.count.mockResolvedValue(0)
  mockPrisma.pcListingComment.count.mockResolvedValue(0)
  mockPrisma.game.count.mockResolvedValue(0)
  mockPrisma.listing.findMany.mockResolvedValue([])
  mockPrisma.pcListing.findMany.mockResolvedValue([])
  mockPrisma.comment.findMany.mockResolvedValue([])
  mockPrisma.pcListingComment.findMany.mockResolvedValue([])
  mockPrisma.game.findMany.mockResolvedValue([])
}

describe('SpamDetectionService', () => {
  let service: SpamDetectionService

  beforeEach(() => {
    vi.clearAllMocks()
    mockCleanRecentActivity()
    service = new SpamDetectionService(mockPrisma as unknown as PrismaClient)
  })

  describe('Rate Limiting Detection', () => {
    it('should detect spam when rate limit is exceeded for listings', async () => {
      vi.mocked(mockPrisma.listing.count).mockResolvedValue(4)
      vi.mocked(mockPrisma.pcListing.count).mockResolvedValue(1)

      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Normal content',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(true)
      expect(result.confidence).toBe(0.95)
      expect(result.method).toBe('rate_limiting')
      expect(result.reason).toContain('Too many recent reports')
    })

    it('should NOT detect spam when within rate limit', async () => {
      vi.mocked(mockPrisma.listing.count).mockResolvedValue(2)

      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Normal content',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(false)
    })

    it('should detect spam when rate limit is exceeded for comments', async () => {
      vi.mocked(mockPrisma.comment.count).mockResolvedValue(9)
      vi.mocked(mockPrisma.pcListingComment.count).mockResolvedValue(1)

      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Normal content',
        entityType: 'comment',
      })

      expect(result.isSpam).toBe(true)
      expect(result.confidence).toBe(0.95)
      expect(result.method).toBe('rate_limiting')
      expect(result.reason).toContain('Too many recent comments')
    })

    it('combines handheld and PC report activity for the rate limit', async () => {
      vi.mocked(mockPrisma.listing.count).mockResolvedValue(3)
      vi.mocked(mockPrisma.pcListing.count).mockResolvedValue(2)

      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Normal content',
        entityType: 'pcListing',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('rate_limiting')
    })

    it('raises the report limit for established accounts', async () => {
      vi.mocked(mockPrisma.user.findUnique).mockResolvedValue({
        createdAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000),
        role: Role.USER,
        trustScore: 0,
      })
      vi.mocked(mockPrisma.listing.count).mockResolvedValue(5)

      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Normal content',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(false)
    })

    it('raises the report limit for trusted accounts while keeping a cap', async () => {
      vi.mocked(mockPrisma.user.findUnique).mockResolvedValue({
        createdAt: new Date(),
        role: Role.USER,
        trustScore: 250,
      })
      vi.mocked(mockPrisma.listing.count).mockResolvedValue(40)

      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Normal content',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('rate_limiting')
    })

    it('uses a dedicated rate limit bucket for games', async () => {
      vi.mocked(mockPrisma.game.count).mockResolvedValue(10)

      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Normal game title',
        entityType: 'game',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('rate_limiting')
      expect(result.reason).toContain('Too many recent games')
      expect(mockPrisma.comment.count).not.toHaveBeenCalled()
      expect(mockPrisma.pcListingComment.count).not.toHaveBeenCalled()
    })
  })

  describe('Duplicate Content Detection', () => {
    it('should detect spam when duplicate listings are found', async () => {
      vi.mocked(mockPrisma.listing.findMany).mockResolvedValue([
        { notes: 'This is spam content' },
        { notes: 'This is spam content' },
        { notes: 'This is spam content' },
      ])

      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'This is spam content',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(true)
      expect(result.confidence).toBe(0.9)
      expect(result.method).toBe('duplicate_detection')
      expect(result.reason).toContain('very similar')
    })

    it('should detect spam when duplicate comments are found', async () => {
      vi.mocked(mockPrisma.comment.findMany).mockResolvedValue([
        { content: 'Spam comment here' },
        { content: 'Spam comment here' },
        { content: 'Spam comment here' },
      ])

      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Spam comment here',
        entityType: 'comment',
      })

      expect(result.isSpam).toBe(true)
      expect(result.confidence).toBe(0.9)
      expect(result.method).toBe('duplicate_detection')
    })

    it('combines handheld and PC report content for duplicate detection', async () => {
      vi.mocked(mockPrisma.listing.findMany).mockResolvedValue([
        { notes: 'Same report notes' },
        { notes: 'Same report notes' },
      ])
      vi.mocked(mockPrisma.pcListing.findMany).mockResolvedValue([{ notes: 'Same report notes' }])

      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Same report notes',
        entityType: 'pcListing',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('duplicate_detection')
    })

    it('combines handheld and PC comment content for duplicate detection', async () => {
      vi.mocked(mockPrisma.comment.findMany).mockResolvedValue([{ content: 'Same comment' }])
      vi.mocked(mockPrisma.pcListingComment.findMany).mockResolvedValue([
        { content: 'Same comment' },
        { content: 'Same comment' },
      ])

      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Same comment',
        entityType: 'comment',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('duplicate_detection')
    })

    it('uses game titles for duplicate game detection', async () => {
      vi.mocked(mockPrisma.game.findMany).mockResolvedValue([
        { title: 'Duplicate Game' },
        { title: 'Duplicate Game' },
        { title: 'Duplicate Game' },
      ])

      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Duplicate Game',
        entityType: 'game',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('duplicate_detection')
      expect(mockPrisma.comment.findMany).not.toHaveBeenCalled()
      expect(mockPrisma.pcListingComment.findMany).not.toHaveBeenCalled()
    })

    it('should NOT detect spam for slightly different content', async () => {
      vi.mocked(mockPrisma.listing.findMany).mockResolvedValue([
        { notes: 'Game runs great on my device' },
        { notes: 'Performance is excellent with these settings' },
      ])

      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Works perfectly with latest driver version',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(false)
    })
  })

  describe('Content Analysis', () => {
    it('should detect spam with excessive capitalization', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'THIS IS ALL CAPS AND LOOKS LIKE SPAM!!!',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('content_analysis')
      expect(result.reason).toContain('excessive capitalization')
    })

    it('should detect spam with excessive punctuation', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Amazing!!! You must see this!!! So great!!!',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('content_analysis')
      expect(result.reason).toContain('excessive punctuation')
    })

    it('should detect spam with repeated characters', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Wooooooow this is amaaaaazing!!!!!',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('content_analysis')
      expect(result.reason).toContain('repeated characters')
    })

    it('should detect spam with suspicious URLs', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Check out this amazing deal at bit.ly/spam123',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('content_analysis')
      expect(result.reason).toContain('suspicious shortened URLs')
    })

    it('should detect spam with excessive emojis combined with other signals', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'GREAT GAME!!! 😀😁😂🤣😃😄😅😆😉😊😋😎😍',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('content_analysis')
      expect(result.reason).toContain('excessive emoji')
    })

    it('should NOT detect spam with normal content', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Game runs smoothly at 60fps with these settings. Highly recommended!',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(false)
    })

    it('should handle mixed spam characteristics', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'CLICK HERE NOW!!!! bit.ly/spam Amaaaaaazing deal!!!',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(true)
      expect(result.confidence).toBeGreaterThan(0.7)
      expect(result.reason).toContain('repeated characters')
      expect(result.reason).toContain('suspicious shortened URLs')
    })
  })

  describe('Pattern Matching', () => {
    it('should detect spam with "click here" pattern', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Click here to get free items',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(true)
      expect(result.confidence).toBe(0.99)
      expect(result.method).toBe('pattern_matching')
      expect(result.reason?.toLowerCase()).toContain('click here')
    })

    it('should detect spam with "buy now" pattern', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Buy now and get 50% off',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('pattern_matching')
    })

    it('should detect spam with pharmacy keywords', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Cheap meds available online pharmacy',
        entityType: 'comment',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('pattern_matching')
    })

    it('should detect gambling spam when gaming terms appear with money signals', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Visit our casino bonus site and bet real money',
        entityType: 'comment',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('pattern_matching')
    })

    it('should not flag casino or poker when used as normal game discussion', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Poker Night runs well, but the casino area dips under 60fps.',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(false)
    })

    it('should detect spam with MLM keywords', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'Join our mlm program and work from home',
        entityType: 'comment',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('pattern_matching')
    })

    it('should NOT detect legitimate gaming content', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'This game is great! Performance is excellent on my Steam Deck.',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(false)
    })
  })

  describe('Configuration', () => {
    it('should respect custom rate limit configuration', async () => {
      const customService = new SpamDetectionService(mockPrisma as unknown as PrismaClient, {
        rateLimitMax: 10,
        rateLimitWindow: 10,
      })

      vi.mocked(mockPrisma.listing.count).mockResolvedValue(9)

      const result = await customService.detectSpam({
        userId: 'user-123',
        content: 'Normal content',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(false)
    })

    it('should allow disabling specific detection methods', async () => {
      const customService = new SpamDetectionService(mockPrisma as unknown as PrismaClient, {
        enableContentAnalysis: false,
        enablePatternMatching: false,
      })

      const result = await customService.detectSpam({
        userId: 'user-123',
        content: 'SPAM SPAM SPAM click here buy now!!!',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(false)
    })
  })

  describe('Edge Cases', () => {
    it('should handle empty content', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: '',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(false)
    })

    it('should handle very short content', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'OK',
        entityType: 'comment',
      })

      expect(result.isSpam).toBe(false)
    })

    it('should handle special characters', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: '¡Hola! ¿Cómo estás? 你好',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(false)
    })

    it('should handle null notes in listing', async () => {
      vi.mocked(mockPrisma.listing.findMany).mockResolvedValue([
        { notes: null },
        { notes: 'Some content' },
      ])

      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'New content',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(false)
    })
  })

  describe('Real-world Scenarios', () => {
    it('should allow legitimate technical content', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content:
          'Works perfectly on Steam Deck with latest Proton GE. GPU driver 535.104.05. Settings: 720p, Medium graphics, 60fps cap. Battery life is about 3-4 hours.',
        entityType: 'listing',
      })

      expect(result.isSpam).toBe(false)
    })

    it('should allow legitimate reviews with enthusiasm', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content:
          'This game is AMAZING! The graphics are incredible and performance is solid. Highly recommend trying it on your device!',
        entityType: 'comment',
      })

      expect(result.isSpam).toBe(false)
    })

    it('should catch obvious spam attempts', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content:
          'BEST DEAL EVER!!! Click here NOW for FREE MONEY!!! Limited time offer!!! bit.ly/getrich',
        entityType: 'comment',
      })

      expect(result.isSpam).toBe(true)
      expect(result.confidence).toBeGreaterThan(0.8)
    })

    it('should catch SEO spam', async () => {
      const result = await service.detectSpam({
        userId: 'user-123',
        content: 'casino poker online gambling bet win money lottery jackpot',
        entityType: 'comment',
      })

      expect(result.isSpam).toBe(true)
      expect(result.method).toBe('pattern_matching')
    })
  })

  describe('Helper Methods - Actual Algorithm Tests', () => {
    describe('normalizeContent', () => {
      it('should convert to lowercase', () => {
        const result = service.normalizeContent('HELLO World')
        expect(result).toBe('hello world')
      })

      it('should remove punctuation', () => {
        const result = service.normalizeContent('Hello, World! How are you?')
        expect(result).toBe('hello world how are you')
      })

      it('should normalize multiple spaces', () => {
        const result = service.normalizeContent('Hello    World   Test')
        expect(result).toBe('hello world test')
      })

      it('should trim whitespace', () => {
        const result = service.normalizeContent('  Hello World  ')
        expect(result).toBe('hello world')
      })

      it('should handle special characters', () => {
        const result = service.normalizeContent('Hello@#$%World!!!')
        expect(result).toBe('helloworld')
      })

      it('should handle empty string', () => {
        const result = service.normalizeContent('')
        expect(result).toBe('')
      })

      it('should handle unicode characters', () => {
        const result = service.normalizeContent('Café ñoño 你好')
        expect(result).toMatch(/caf/)
        expect(result).not.toContain('é')
      })
    })

    describe('calculateSimilarity', () => {
      it('should return 1.0 for identical strings', () => {
        const similarity = service.calculateSimilarity('hello world', 'hello world')
        expect(similarity).toBe(1.0)
      })

      it('should return 0.0 for completely different strings', () => {
        const similarity = service.calculateSimilarity('hello world', 'foo bar')
        expect(similarity).toBe(0.0)
      })

      it('should detect partial overlap', () => {
        const similarity = service.calculateSimilarity('hello world test', 'hello world example')
        expect(similarity).toBeGreaterThanOrEqual(0.5)
        expect(similarity).toBeLessThan(1.0)
      })

      it('should handle word order differences (acceptable for spam detection)', () => {
        const similarity = service.calculateSimilarity('great game runs', 'runs game great')
        expect(similarity).toBe(1.0)
      })

      it('should properly handle word frequency differences', () => {
        const similarity = service.calculateSimilarity('spam spam spam', 'spam')
        expect(similarity).toBeCloseTo(0.33, 1)
      })

      it('should detect repeated spam patterns', () => {
        const text1 = 'buy buy buy now now'
        const text2 = 'buy now'
        const similarity = service.calculateSimilarity(text1, text2)
        expect(similarity).toBeLessThan(0.5)
      })

      it('should handle repeated words adding to dissimilarity', () => {
        const similarity = service.calculateSimilarity('hello world', 'hello world extra words')
        expect(similarity).toBeGreaterThanOrEqual(0.5)
        expect(similarity).toBeLessThan(1.0)
      })

      it('should calculate similarity for realistic spam cases', () => {
        const original = 'buy now limited offer click here'
        const variant = 'buy now limited time click here'
        const similarity = service.calculateSimilarity(original, variant)
        expect(similarity).toBeGreaterThan(0.7)
      })

      it('should show low similarity for legitimate variations', () => {
        const text1 = 'game runs perfectly on my device with latest drivers'
        const text2 = 'excellent performance with optimal settings and good battery'
        const similarity = service.calculateSimilarity(text1, text2)
        expect(similarity).toBeLessThan(0.3)
      })

      it('should handle empty strings', () => {
        const similarity = service.calculateSimilarity('', '')
        expect(similarity).toBe(1)
      })

      it('should handle one empty string', () => {
        const similarity = service.calculateSimilarity('hello', '')
        expect(similarity).toBe(0)
      })
    })

    describe('Content Analysis Patterns', () => {
      it('should correctly detect capitalization ratio', async () => {
        const highCaps = 'THIS IS MOSTLY CAPS TEXT'
        const lowCaps = 'This is mostly lowercase text'

        const highCapsResult = await service.detectSpam({
          userId: 'user-123',
          content: highCaps,
          entityType: 'listing',
        })

        const lowCapsResult = await service.detectSpam({
          userId: 'user-123',
          content: lowCaps,
          entityType: 'listing',
        })

        expect(highCapsResult.isSpam).toBe(true)
        expect(lowCapsResult.isSpam).toBe(false)
      })

      it('should detect repeated character patterns', async () => {
        const withRepeats = 'Hellooooooo woooorld'
        const withoutRepeats = 'Hello world'

        const withRepeatsResult = await service.detectSpam({
          userId: 'user-123',
          content: withRepeats,
          entityType: 'listing',
        })

        const withoutRepeatsResult = await service.detectSpam({
          userId: 'user-123',
          content: withoutRepeats,
          entityType: 'listing',
        })

        expect(withRepeatsResult.isSpam).toBe(true)
        expect(withoutRepeatsResult.isSpam).toBe(false)
      })

      it('should detect URL patterns', async () => {
        const withSuspiciousUrl = 'Check out this link bit.ly/test'
        const withLegitUrl = 'Visit our website example.com'

        const suspiciousResult = await service.detectSpam({
          userId: 'user-123',
          content: withSuspiciousUrl,
          entityType: 'listing',
        })

        const legitResult = await service.detectSpam({
          userId: 'user-123',
          content: withLegitUrl,
          entityType: 'listing',
        })

        expect(suspiciousResult.isSpam).toBe(true)
        expect(legitResult.isSpam).toBe(false)
      })
    })

    describe('Advanced Pattern Detection', () => {
      it('should detect modern crypto scam patterns', async () => {
        const cryptoScams = [
          'Free NFT airdrop! Claim your tokens now',
          'Join our exclusive Discord for 100x gains',
          'Connect wallet to verify ownership',
          'DM me for whitelist spot',
        ]

        for (const scam of cryptoScams) {
          const result = await service.detectSpam({
            userId: 'user-123',
            content: scam,
            entityType: 'comment',
          })
          expect(result.isSpam).toBe(true)
          expect(result.method).toBe('pattern_matching')
        }
      })

      it('should detect suspicious TLDs', async () => {
        const result = await service.detectSpam({
          userId: 'user-123',
          content: 'Check out this site example.xyz for amazing deals',
          entityType: 'comment',
        })

        expect(result.isSpam).toBe(true)
        expect(result.method).toBe('pattern_matching')
      })

      it('should detect leetspeak obfuscation', async () => {
        const result = await service.detectSpam({
          userId: 'user-123',
          content: 'Fr33 b1tc0!n w1n c@$h pr1z3',
          entityType: 'comment',
        })

        expect(result.isSpam).toBe(true)
        expect(result.method).toBe('pattern_matching')
      })

      it('should detect excessive URLs', async () => {
        const result = await service.detectSpam({
          userId: 'user-123',
          content:
            'Check these links: https://example1.com https://example2.com https://example3.com https://example4.com',
          entityType: 'comment',
        })

        expect(result.isSpam).toBe(true)
        expect(result.method).toBe('pattern_matching')
      })

      it('should allow legitimate game discussion', async () => {
        const legitContent = [
          'This emulator runs Pokemon really well on my device',
          'Great performance with RetroArch on Steam Deck',
          'You can download the latest version from the official site',
        ]

        for (const content of legitContent) {
          const result = await service.detectSpam({
            userId: 'user-123',
            content,
            entityType: 'listing',
          })
          expect(result.isSpam).toBe(false)
        }
      })

      it('should handle combined spam signals', async () => {
        const result = await service.detectSpam({
          userId: 'user-123',
          content: 'FREE AIRDROP!!! bit.ly/crypto claim your tokens DM me now!!!',
          entityType: 'comment',
        })

        expect(result.isSpam).toBe(true)
        expect(result.confidence).toBeGreaterThan(0.9)
        expect(result.method).toBe('content_analysis')
      })
    })
  })
})
