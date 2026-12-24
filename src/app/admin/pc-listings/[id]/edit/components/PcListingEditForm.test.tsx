import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import EditPcListingClientPage from '@/app/admin/pc-listings/[id]/edit/EditPcListingClientPage'
import { customField, emulatorId, fieldId } from '@/features/reports/last-settings/tests/fixtures'
import { createApiWrapper } from '@/test/api'
import { ApprovalStatus, CustomFieldType, PcOs } from '@orm'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const reportId = fieldId(40)
const brand = { id: fieldId(33), name: 'Brand' }
const system = { id: fieldId(31), name: 'Test system' }
const emulator = { id: emulatorId, name: 'Test Emulator' }
const version = customField(10, CustomFieldType.TEXT, { label: 'Emulator Version' })
const scale = customField(12, CustomFieldType.RANGE, {
  label: 'Scale',
  rangeMin: 0,
  rangeMax: 10,
  defaultValue: 5,
})

const storedReport = {
  id: reportId,
  gameId: fieldId(30),
  cpuId: fieldId(32),
  gpuId: null,
  emulatorId,
  performanceId: 1,
  memorySize: 16,
  os: PcOs.LINUX,
  osVersion: 'Fedora 41',
  notes: 'Old notes',
  status: ApprovalStatus.APPROVED,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  author: { id: fieldId(41), name: 'Author' },
  game: { id: fieldId(30), title: 'Test game', status: ApprovalStatus.APPROVED, system },
  cpu: { id: fieldId(32), modelName: 'Ryzen 7', brand },
  gpu: null,
  emulator,
  customFieldValues: [{ value: '1.2.3', customFieldDefinition: { id: version.id } }],
}

const update = vi.fn<(input: unknown) => unknown>()

beforeEach(() => {
  push.mockReset()
  update
    .mockReset()
    .mockReturnValue({ id: reportId, status: ApprovalStatus.APPROVED, processedAt: null })
})

function renderPage(answers: Record<string, (input: unknown) => unknown> = {}) {
  render(<EditPcListingClientPage pcListingId={reportId} />, {
    wrapper: createApiWrapper({
      'pcListings.getForEdit': () => storedReport,
      'pcListings.updateAdmin': update,
      'performanceScales.get': () => [{ id: 1, label: 'Perfect', rank: 5, description: null }],
      'customFieldDefinitions.getByEmulator': () =>
        [version, scale].map((field) => ({ ...field, emulator, category: null })),
      ...answers,
    }),
  })
}

it('saves corrected PC hardware without answering settings for the author', async () => {
  const user = userEvent.setup()
  renderPage()
  await screen.findByText('Custom Fields for Selected Emulator')
  expect(screen.getByRole('heading', { name: 'Edit PC Report' })).toBeInTheDocument()

  const memory = screen.getByLabelText('RAM (GB) *')
  await user.clear(memory)
  await user.type(memory, '32')
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  await waitFor(() =>
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        id: reportId,
        cpuId: storedReport.cpuId,
        memorySize: 32,
        os: PcOs.LINUX,
        osVersion: 'Fedora 41',
        customFieldValues: [
          { customFieldDefinitionId: version.id, value: '1.2.3' },
          { customFieldDefinitionId: scale.id, value: null },
        ],
      }),
    ),
  )
  await waitFor(() => expect(push).toHaveBeenCalledWith('/admin/pc-listings'))
})

it('says when the PC Report cannot be loaded', async () => {
  renderPage({
    'pcListings.getForEdit': () => {
      throw new Error('Server unavailable')
    },
  })

  expect(await screen.findByText('Unable to load PC report')).toBeInTheDocument()
})
