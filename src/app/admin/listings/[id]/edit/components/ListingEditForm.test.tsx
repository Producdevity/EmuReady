import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { customField, emulatorId, fieldId } from '@/features/reports/last-settings/tests/fixtures'
import { api } from '@/lib/api'
import { createApiWrapper } from '@/test/api'
import { ApprovalStatus, CustomFieldType } from '@orm'
import ListingEditForm from './ListingEditForm'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const reportId = fieldId(40)
const system = { id: fieldId(31), name: 'Test system' }
const emulator = { id: emulatorId, name: 'Test Emulator' }
const version = customField(10, CustomFieldType.TEXT, { label: 'Emulator Version' })
const feature = customField(11, CustomFieldType.BOOLEAN, {
  label: 'Enable feature',
  isRequired: true,
  defaultValue: true,
})
const scale = customField(12, CustomFieldType.RANGE, {
  label: 'Scale',
  rangeMin: 0,
  rangeMax: 10,
  defaultValue: 5,
})

const storedReport = {
  id: reportId,
  gameId: fieldId(30),
  deviceId: fieldId(32),
  emulatorId,
  performanceId: 1,
  notes: 'Old notes',
  status: ApprovalStatus.APPROVED,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  author: { id: fieldId(41), name: 'Author' },
  game: { id: fieldId(30), title: 'Test game', status: ApprovalStatus.APPROVED, system },
  device: {
    id: fieldId(32),
    modelName: 'Test device',
    brand: { id: fieldId(33), name: 'Test brand' },
    soc: null,
  },
  emulator,
  customFieldValues: [{ value: '1.2.3', customFieldDefinition: { id: version.id } }],
}

const update = vi.fn<(input: unknown) => unknown>()

beforeEach(() => {
  update.mockReset().mockReturnValue(storedReport)
})

function EditPage() {
  const reportQuery = api.listings.getForEdit.useQuery({ id: reportId })
  return reportQuery.data ? <ListingEditForm listing={reportQuery.data} /> : null
}

it.each([
  { unanswered: 'an optional number', fields: [version, scale] },
  { unanswered: 'a required switch', fields: [version, feature] },
])('keeps $unanswered with a default unanswered in a notes-only edit', async ({ fields }) => {
  const user = userEvent.setup()
  render(<EditPage />, {
    wrapper: createApiWrapper({
      'listings.getForEdit': () => storedReport,
      'listings.updateListingAdmin': update,
      'performanceScales.get': () => [{ id: 1, label: 'Perfect', rank: 5, description: null }],
      'customFieldDefinitions.getByEmulator': () =>
        fields.map((field) => ({ ...field, emulator, category: null })),
    }),
  })
  await screen.findByText('Custom Fields for Selected Emulator')

  const notes = screen.getByLabelText('Notes')
  await user.clear(notes)
  await user.type(notes, 'New notes')
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  await waitFor(() =>
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        notes: 'New notes',
        customFieldValues: [
          { customFieldDefinitionId: version.id, value: '1.2.3' },
          { customFieldDefinitionId: fields[1].id, value: null },
        ],
      }),
    ),
  )
})
