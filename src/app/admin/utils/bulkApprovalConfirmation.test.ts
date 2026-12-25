import { describe, expect, it, vi } from 'vitest'
import { confirmBulkApproval } from './bulkApprovalConfirmation'

const NO_RISK = { highestSeverity: null }
const HIGH_RISK = { highestSeverity: 'high' } as const

describe('confirmBulkApproval', () => {
  it.each([
    { authorRiskProfile: NO_RISK, submissionRiskProfile: HIGH_RISK },
    { authorRiskProfile: HIGH_RISK, submissionRiskProfile: NO_RISK },
    { authorRiskProfile: HIGH_RISK },
  ])('names the users behind selected reports with a warning: %j', async (risk) => {
    const confirm = vi.fn().mockResolvedValue(true)

    const isConfirmed = await confirmBulkApproval(
      [
        { id: '1', author: { name: 'LunaPad' }, ...risk },
        { id: '2', author: { name: 'tarn' } },
        { id: '3', author: { name: 'not selected' }, ...risk },
      ],
      ['1', '2'],
      confirm,
      'handheld report',
    )

    expect(isConfirmed).toBe(true)
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Approve 2 handheld reports?',
        details: [
          { label: 'With a risk warning', value: '1', tone: 'danger' },
          { label: 'Sent by', value: 'LunaPad' },
        ],
      }),
    )
  })

  it('shows no warning when no selected report has one', async () => {
    const confirm = vi.fn().mockResolvedValue(false)

    const isConfirmed = await confirmBulkApproval(
      [{ id: '1', authorRiskProfile: NO_RISK, submissionRiskProfile: NO_RISK }],
      ['1'],
      confirm,
      'PC report',
    )

    expect(isConfirmed).toBe(false)
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Approve 1 PC report?', details: undefined }),
    )
  })
})
