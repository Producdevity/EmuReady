import { describe, expect, it, vi } from 'vitest'
import { confirmBulkApproval } from './bulkApprovalConfirmation'

const risk = {
  listingId: '00000000-0000-4000-a000-000000000001',
  highestSeverity: 'high',
  signals: [
    {
      type: 'PLACEHOLDER_EMULATOR_VERSION',
      severity: 'high',
      label: 'Placeholder version',
      description: 'The emulator version is not a real one.',
    },
  ],
} as const

function report(title: string, name: string) {
  return { game: { title }, author: { id: name, name } }
}

describe('confirmBulkApproval', () => {
  it('names every report with a warning and why', async () => {
    const confirm = vi.fn().mockResolvedValue(true)

    const isConfirmed = await confirmBulkApproval(
      [
        {
          ...report('Skate 3', 'LunaPad'),
          submissionRiskProfile: { ...risk, signals: [...risk.signals] },
        },
        report('Cuphead', 'tarn'),
      ],
      confirm,
      'handheld report',
    )

    expect(isConfirmed).toBe(true)
    expect(confirm).toHaveBeenCalledExactlyOnceWith({
      title: 'Approve 2 handheld reports?',
      description: '1 handheld report has a warning. Reports of banned users are rejected instead.',
      details: [{ label: 'LunaPad', value: 'Skate 3: Placeholder version' }],
      confirmText: 'Approve 2 handheld reports',
    })
  })

  it('shows no warning when no report has one', async () => {
    const confirm = vi.fn().mockResolvedValue(false)

    expect(await confirmBulkApproval([report('Cuphead', 'tarn')], confirm, 'PC report')).toBe(false)
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Approve 1 PC report?',
        description: 'Reports of banned users are rejected instead.',
        details: [],
      }),
    )
  })
})
