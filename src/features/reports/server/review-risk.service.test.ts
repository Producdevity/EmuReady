import { describe, expect, it, vi } from 'vitest'
import { RISK_SIGNAL_TYPES, type AuthorRiskProfile } from '@/schemas/authorRisk'
import { type Severity } from '@/schemas/common'
import { SUBMISSION_RISK_SIGNAL_TYPES, type SubmissionRiskProfile } from '@/schemas/submissionRisk'
import { Role } from '@orm/client'
import {
  attachReviewRiskProfiles,
  canViewReviewRiskProfiles,
  getActiveAuthorBansForReviewRisk,
  getAutoRejectableReviewRiskItems,
  getAutoRejectableReviewRiskPreview,
  getRiskyReviewItemIds,
} from './review-risk.service'

function authorRisk(authorId: string, severity: Severity | null): AuthorRiskProfile {
  return {
    authorId,
    highestSeverity: severity,
    signals: severity
      ? [{ type: RISK_SIGNAL_TYPES.ACTIVE_BAN, severity, label: 'Ban', description: 'Spam' }]
      : [],
  }
}

function submissionRisk(listingId: string, severity: Severity | null): SubmissionRiskProfile {
  return {
    listingId,
    highestSeverity: severity,
    signals: severity
      ? [
          {
            type: SUBMISSION_RISK_SIGNAL_TYPES.PLACEHOLDER_EMULATOR_VERSION,
            severity,
            label: 'Placeholder version',
            description: 'Looks like placeholder text',
          },
        ]
      : [],
  }
}

function profiles(authors: AuthorRiskProfile[], submissions: SubmissionRiskProfile[]) {
  return {
    authorRiskProfiles: new Map(authors.map((profile) => [profile.authorId, profile])),
    submissionRiskProfiles: new Map(submissions.map((profile) => [profile.listingId, profile])),
  }
}

function candidate(id: string, authorId: string | null) {
  return { id, authorId, customFieldValues: [] }
}

describe('reports that the risk action may reject', () => {
  const candidates = [
    candidate('both', 'new-author'),
    candidate('author-only', 'banned-author'),
    candidate('submission-only', 'clean-author'),
    candidate('medium-submission', 'new-author'),
    candidate('clean', 'clean-author'),
  ]
  const risks = profiles(
    [
      authorRisk('new-author', 'low'),
      authorRisk('banned-author', 'high'),
      authorRisk('clean-author', null),
    ],
    [
      submissionRisk('both', 'high'),
      submissionRisk('submission-only', 'high'),
      submissionRisk('medium-submission', 'medium'),
    ],
  )

  it('takes a high author risk, or a high submission risk by an author with any risk', () => {
    expect(getAutoRejectableReviewRiskItems(candidates, risks)).toEqual([
      {
        id: 'both',
        processedNotes:
          'Automatically rejected by review risk bulk action: submission risk high severity; author risk low severity (1 signal).',
      },
      {
        id: 'author-only',
        processedNotes:
          'Automatically rejected by review risk bulk action: author risk high severity (1 signal).',
      },
    ])
  })

  it('previews how many it rejects and how many have a risk', () => {
    expect(getAutoRejectableReviewRiskPreview(candidates, risks)).toEqual({
      eligibleCount: 2,
      reviewRiskQueueCount: 4,
    })
  })

  it('rejects nothing for a high severity without a signal that explains it', () => {
    const unexplained = profiles(
      [
        { ...authorRisk('banned-author', null), highestSeverity: 'high' },
        authorRisk('new-author', 'low'),
      ],
      [{ ...submissionRisk('both', null), highestSeverity: 'high' }],
    )

    expect(getAutoRejectableReviewRiskItems(candidates, unexplained)).toEqual([])
  })
})

describe('risk profiles on reports', () => {
  it('gives a report without risks empty profiles', () => {
    expect(
      attachReviewRiskProfiles([{ id: 'clean', authorId: 'clean-author' }], profiles([], [])),
    ).toEqual([
      {
        id: 'clean',
        authorId: 'clean-author',
        authorRiskProfile: authorRisk('clean-author', null),
        submissionRiskProfile: submissionRisk('clean', null),
      },
    ])
  })

  it('judges reports without an author on the report alone', () => {
    const candidates = [candidate('risky', null), candidate('clean', null)]
    const risky = submissionRisk('risky', 'high')
    const risks = profiles([authorRisk('banned-author', 'high')], [risky])

    expect(attachReviewRiskProfiles(candidates, risks)).toMatchObject([
      { id: 'risky', authorRiskProfile: null, submissionRiskProfile: risky },
      {
        id: 'clean',
        authorRiskProfile: null,
        submissionRiskProfile: submissionRisk('clean', null),
      },
    ])
    expect(getRiskyReviewItemIds(candidates, risks)).toEqual(['risky'])
    expect(getAutoRejectableReviewRiskItems(candidates, risks)).toEqual([])
  })

  it('looks up no bans for a report without an author', async () => {
    const findMany = vi.fn()

    await expect(
      getActiveAuthorBansForReviewRisk({ userBan: { findMany } }, null),
    ).resolves.toEqual([])
    expect(findMany).not.toHaveBeenCalled()
  })

  it.each([
    [null, false],
    [Role.AUTHOR, false],
    [Role.DEVELOPER, true],
    [Role.MODERATOR, true],
  ])('shows risk profiles to %s: %s', (role, visible) => {
    expect(canViewReviewRiskProfiles(role)).toBe(visible)
  })
})
