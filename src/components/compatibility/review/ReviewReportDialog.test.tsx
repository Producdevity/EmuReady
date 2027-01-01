import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RISK_SIGNAL_TYPES } from '@/schemas/authorRisk'
import { SUBMISSION_RISK_SIGNAL_TYPES } from '@/schemas/submissionRisk'
import { ApprovalStatus, CustomFieldType } from '@orm'
import { ReviewReportDialog } from './ReviewReportDialog'
import { type ReviewSource } from './reviewSource'
import type { ComponentProps } from 'react'

const baseReport = {
  authorId: 'author-1',
  game: {
    title: 'Mario Kart 8 Deluxe',
    imageUrl: null,
    system: { name: 'Nintendo Switch' },
  },
  device: { brand: { name: 'ASUS' }, modelName: 'ROG Ally' },
  emulator: { name: 'Ryujinx' },
  author: { id: 'author-1', name: 'Reviewer' },
  createdAt: new Date('2026-05-19T10:00:00Z'),
  performance: { rank: 4, label: 'Great', description: 'Runs well' },
  notes: 'Runs at a stable frame rate.',
  customFieldValues: [
    {
      value: '1.2.3',
      customFieldDefinition: {
        type: CustomFieldType.TEXT,
        label: 'Emulator Version',
        name: 'emulator_version',
      },
    },
  ],
  authorRiskProfile: {
    authorId: 'author-1',
    highestSeverity: 'low',
    signals: [
      {
        type: RISK_SIGNAL_TYPES.NEW_AUTHOR,
        severity: 'low',
        label: 'New Author',
        description: 'No previously approved listings',
      },
    ],
  },
  submissionRiskProfile: {
    listingId: 'listing-1',
    highestSeverity: 'high',
    signals: [
      {
        type: SUBMISSION_RISK_SIGNAL_TYPES.PLACEHOLDER_EMULATOR_VERSION,
        severity: 'high',
        label: 'Placeholder Emulator Version',
        description: 'Submitted emulator version resembles placeholder text.',
      },
    ],
  },
} satisfies ReviewSource

const { device: _device, ...sharedReport } = baseReport
const pcReport = {
  ...sharedReport,
  cpu: { brand: { name: 'AMD' }, modelName: 'Ryzen 7' },
  gpu: { brand: { name: 'NVIDIA' }, modelName: 'RTX 4070' },
} satisfies ReviewSource

function renderDialog(props: Partial<ComponentProps<typeof ReviewReportDialog>> = {}) {
  const onSubmit = vi.fn()
  render(
    <ReviewReportDialog
      reportType="handheld"
      report={baseReport}
      decision={ApprovalStatus.APPROVED}
      onClose={vi.fn()}
      onSubmit={onSubmit}
      isSubmitting={false}
      {...props}
    />,
  )
  return { onSubmit }
}

describe('ReviewReportDialog', () => {
  it('keeps an unnamed existing author linked instead of marking the report anonymous', () => {
    renderDialog({ report: { ...baseReport, author: { id: 'author-1', name: null } } })

    expect(screen.getByRole('link', { name: 'Unknown' })).toHaveAttribute('href', '/users/author-1')
    expect(screen.queryByText('Anonymous')).not.toBeInTheDocument()
  })

  it('renders an anonymized report without a profile link', () => {
    renderDialog({ report: { ...baseReport, author: null, authorId: null } })

    expect(screen.getByText('Anonymous')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('shows combined review risk and custom fields for approval', () => {
    renderDialog()

    expect(
      screen.getByRole('dialog', { name: 'Approve Handheld Report: Mario Kart 8 Deluxe' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Review Risk Warning')).toBeInTheDocument()
    expect(screen.getByText('Submission Risk')).toBeInTheDocument()
    expect(screen.getByText('Placeholder Emulator Version')).toBeInTheDocument()
    expect(screen.getByText('Author Risk')).toBeInTheDocument()
    expect(screen.getByText('New Author')).toBeInTheDocument()
    expect(screen.getByText('Emulator Settings')).toBeInTheDocument()
    expect(screen.getByText('Emulator Version')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Approve Anyway' })).toBeInTheDocument()
  })

  it('approves without notes', () => {
    const { onSubmit } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: 'Approve Anyway' }))

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith(undefined)
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('rejects a PC report with a preset as the reason', () => {
    const { onSubmit } = renderDialog({
      reportType: 'pc',
      decision: ApprovalStatus.REJECTED,
      report: pcReport,
    })

    expect(
      screen.getByRole('dialog', { name: 'Reject PC Report: Mario Kart 8 Deluxe' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Missing information' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Rejection' }))

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith('Missing information')
  })

  it('renders expanded custom fields with duplicate labels without key collisions', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    renderDialog({
      report: {
        ...baseReport,
        customFieldValues: [
          { value: 'on', customFieldDefinition: { type: CustomFieldType.TEXT, label: 'Audio' } },
          { value: 'off', customFieldDefinition: { type: CustomFieldType.TEXT, label: 'Debug' } },
          {
            value: '1.0.0',
            customFieldDefinition: {
              type: CustomFieldType.TEXT,
              label: 'Version',
            },
          },
          {
            value: 'enabled',
            customFieldDefinition: {
              type: CustomFieldType.TEXT,
              label: 'Duplicate',
            },
          },
          {
            value: 'disabled',
            customFieldDefinition: {
              type: CustomFieldType.TEXT,
              label: 'Duplicate',
            },
          },
        ],
      },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Show 2 more settings' }))

    const duplicateKeyWarnings = consoleError.mock.calls.filter((call) =>
      call.some((value) => String(value).includes('Encountered two children with the same key')),
    )
    expect(duplicateKeyWarnings).toHaveLength(0)
    expect(screen.getByText('enabled')).toBeInTheDocument()
    expect(screen.getByText('disabled')).toBeInTheDocument()

    consoleError.mockRestore()
  })

  it('lists settings in the order of their categories and fields', () => {
    const graphics = { id: 'graphics', name: 'Graphics', displayOrder: 0 }
    const audio = { id: 'audio', name: 'Audio', displayOrder: 1 }
    renderDialog({
      report: {
        ...baseReport,
        customFieldValues: [
          {
            value: 'uncategorized',
            customFieldDefinition: { type: CustomFieldType.TEXT, label: 'Notes', categoryOrder: 0 },
          },
          {
            value: 'alsa',
            customFieldDefinition: {
              type: CustomFieldType.TEXT,
              label: 'Audio Driver',
              categoryId: audio.id,
              category: audio,
              categoryOrder: 0,
            },
          },
          {
            value: 'vulkan',
            customFieldDefinition: {
              type: CustomFieldType.TEXT,
              label: 'Graphics API',
              categoryId: graphics.id,
              category: graphics,
              categoryOrder: 0,
              displayOrder: 1,
            },
          },
          {
            value: '2x',
            customFieldDefinition: {
              type: CustomFieldType.TEXT,
              label: 'Resolution',
              categoryId: graphics.id,
              category: graphics,
              categoryOrder: 0,
              displayOrder: 0,
            },
          },
        ],
      },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Show 1 more setting' }))

    const labels = screen.getAllByRole('term').map((term) => term.textContent)
    expect(labels.slice(-4)).toEqual(['Resolution', 'Graphics API', 'Audio Driver', 'Notes'])
  })

  it('formats range answers stored as text and keeps other text as written', () => {
    const range = { type: CustomFieldType.RANGE, rangeUnit: 'x', rangeDecimals: 1 }
    renderDialog({
      report: {
        ...baseReport,
        customFieldValues: [
          { value: '2', customFieldDefinition: { ...range, label: 'Scale' } },
          { value: '1280x960', customFieldDefinition: { ...range, label: 'Size' } },
        ],
      },
    })

    expect(screen.getByText('2.0x')).toBeInTheDocument()
    expect(screen.getByText('1280x960')).toBeInTheDocument()
  })

  it('shows the hardware of each kind of report', () => {
    renderDialog()
    expect(screen.getByText('ASUS ROG Ally')).toBeInTheDocument()

    renderDialog({ reportType: 'pc', report: pcReport })
    expect(screen.getByText('AMD Ryzen 7')).toBeInTheDocument()
    expect(screen.getByText('NVIDIA RTX 4070')).toBeInTheDocument()
  })
})
