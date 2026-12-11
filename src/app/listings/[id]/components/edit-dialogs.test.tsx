import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EditPcListingButton from '@/app/pc-listings/[id]/components/EditPcListingButton'
import EditPcListingModal from '@/app/pc-listings/[id]/components/EditPcListingModal'
import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { customField, emulatorId, fieldId } from '@/features/reports/last-settings/tests/fixtures'
import { createApiWrapper } from '@/test/api'
import { CustomFieldType, PcOs } from '@orm'
import EditListingButton from './EditListingButton'
import EditListingModal from './EditListingModal'

vi.mock('@clerk/nextjs', () => ({ useUser: () => ({ user: { id: 'user' } }) }))
vi.mock('@/lib/dynamic-imports', async () => ({
  MarkdownEditor: (await import('@/components/ui/form/MarkdownEditor')).MarkdownEditor,
}))

const access: ReportEditAccess = { canEdit: true, grant: 'pending', remainingMinutes: null }
const version = customField(10, CustomFieldType.TEXT, { label: 'Version', isRequired: true })
const cache = customField(11, CustomFieldType.BOOLEAN, { label: 'Cache', isRequired: true })
const scale = customField(12, CustomFieldType.RANGE, { label: 'Scale', rangeMin: 0, rangeMax: 100 })
const part = { id: fieldId(30), modelName: 'Model', brand: { id: fieldId(31), name: 'Brand' } }
const report = {
  id: fieldId(1),
  performanceId: 1,
  notes: 'Runs well',
  game: { id: fieldId(2), title: 'Test game', system: { id: fieldId(3), name: 'Test system' } },
  device: part,
  cpu: part,
  gpu: null,
  memorySize: 16,
  os: PcOs.WINDOWS,
  osVersion: '11',
  emulator: {
    id: emulatorId,
    name: 'Test emulator',
    customFieldDefinitions: [version, cache, scale],
  },
  customFieldValues: [{ customFieldDefinition: scale, value: '85%' }],
}
const performance = [{ id: 1, label: 'Perfect', rank: 5, description: null }]

const update = vi.fn()
const onClose = vi.fn()

describe.each([
  {
    kind: 'Handheld Report',
    router: 'listings',
    dialog: <EditListingModal listingId={report.id} access={access} onClose={onClose} />,
    button: <EditListingButton listingId={report.id} />,
    hardware: {},
  },
  {
    kind: 'PC Report',
    router: 'pcListings',
    dialog: <EditPcListingModal pcListingId={report.id} access={access} onClose={onClose} />,
    button: <EditPcListingButton pcListingId={report.id} />,
    hardware: { memorySize: 16, os: PcOs.WINDOWS, osVersion: '11' },
  },
])('Edit $kind', ({ kind, router, dialog, button, hardware }) => {
  const load = vi.fn()
  const canEdit = vi.fn()

  function open(content = dialog) {
    return render(content, {
      wrapper: createApiWrapper({
        [`${router}.getForUserEdit`]: load,
        [`${router}.canEdit`]: canEdit,
        [`${router}.update`]: update,
        'performanceScales.get': () => performance,
        'listings.performanceScales': () => performance,
      }),
    })
  }

  beforeEach(() => {
    vi.clearAllMocks()
    load.mockReturnValue(report)
    canEdit.mockReturnValue(access)
    update.mockReturnValue({ id: report.id })
  })

  it('marks every missing required setting at once, then saves', async () => {
    const user = userEvent.setup()
    open()
    await user.click(await screen.findByRole('button', { name: 'Save changes' }))

    const versionField = screen.getByLabelText('Version *')
    await waitFor(() => expect(versionField).toHaveAccessibleDescription('Version is required'))
    expect(screen.getByRole('radiogroup', { name: /Cache/ })).toHaveAccessibleDescription(
      'Cache is required',
    )
    expect(update).not.toHaveBeenCalled()

    await user.type(versionField, '1.2')
    await user.click(screen.getByRole('radio', { name: 'Off' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(update).toHaveBeenCalledWith({
      id: report.id,
      performanceId: 1,
      notes: 'Runs well',
      ...hardware,
      customFieldValues: [
        { customFieldDefinitionId: version.id, value: '1.2' },
        { customFieldDefinitionId: cache.id, value: false },
        { customFieldDefinitionId: scale.id, value: 85 },
      ],
    })
  })

  it('starts every opening from the saved report', async () => {
    const view = open()
    expect(await screen.findByDisplayValue('Runs well')).toBeInTheDocument()
    view.rerender(null)
    await new Promise((resolve) => setTimeout(resolve))

    load.mockReturnValue({ ...report, notes: 'Saved in the meantime' })
    view.rerender(dialog)
    expect(await screen.findByDisplayValue('Saved in the meantime')).toBeInTheDocument()
  })

  it('locks the form while it saves and keeps the changes when saving fails', async () => {
    const user = userEvent.setup()
    load.mockReturnValue({
      ...report,
      emulator: { ...report.emulator, customFieldDefinitions: [scale] },
    })
    let refuse = (_error: Error) => {}
    update.mockReturnValue(new Promise((_resolve, reject) => (refuse = reject)))
    open()

    const notes = await screen.findByDisplayValue('Runs well')
    await user.type(notes, ' now')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(notes).toBeDisabled())

    refuse(new Error('Refused'))
    await waitFor(() => expect(notes).toBeEnabled())
    expect(notes).toHaveValue('Runs well now')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('says that the report can no longer be edited once saving is refused', async () => {
    const user = userEvent.setup()
    load.mockReturnValue({
      ...report,
      emulator: { ...report.emulator, customFieldDefinitions: [scale] },
    })
    update.mockImplementation(() => {
      canEdit.mockReturnValue({ canEdit: false, refusal: 'rejected' })
      throw new Error('Rejected reports cannot be edited')
    })
    open(button)
    await user.click(await screen.findByRole('button', { name: 'Edit report' }))
    const notes = await screen.findByDisplayValue('Runs well')
    await user.type(notes, ' now')
    expect(screen.getByRole('status')).toHaveTextContent('until a moderator has reviewed it')

    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('A moderator has rejected this report'),
    )
    expect(notes).toHaveValue('Runs well now')
  })

  it('says why a report could not be loaded', async () => {
    load.mockImplementation(() => {
      throw new Error('Not allowed')
    })
    open()
    expect(await screen.findByRole('alert')).toHaveTextContent('Not allowed')
    expect(screen.getByRole('dialog', { name: `Edit ${kind}` })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull()
  })
})
