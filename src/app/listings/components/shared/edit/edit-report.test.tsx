import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TRPCClientError } from '@trpc/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { customField, emulatorId, fieldId } from '@/features/reports/last-settings/tests/fixtures'
import toast from '@/lib/toast'
import { createApiWrapper } from '@/test/api'
import { CustomFieldType, PcOs } from '@orm'
import { EditReport } from './EditReport'

const clerk = vi.hoisted(() => ({ user: { id: 'user' } as { id: string } | null }))
const push = vi.hoisted(() => vi.fn())

vi.mock('@clerk/nextjs', () => ({
  SignInButton: () => null,
  SignUpButton: () => null,
  useUser: () => ({ isLoaded: true, user: clerk.user }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))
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

describe.each([
  {
    reportType: 'handheld',
    label: 'Handheld Report',
    router: 'listings',
    href: `/listings/${report.id}`,
    hardware: {},
  },
  {
    reportType: 'pc',
    label: 'PC Report',
    router: 'pcListings',
    href: `/pc-listings/${report.id}`,
    hardware: { memorySize: 16, os: PcOs.WINDOWS, osVersion: '11' },
  },
] as const)('Edit $label', ({ reportType, label, router, href, hardware }) => {
  const page = <EditReport reportType={reportType} reportId={report.id} />
  const load = vi.fn()
  const canEdit = vi.fn()

  function open() {
    return render(page, {
      wrapper: createApiWrapper({
        [`${router}.getForUserEdit`]: load,
        [`${router}.canEdit`]: canEdit,
        [`${router}.update`]: update,
        [`${router}.byId`]: () => ({ game: { ...report.game, imageUrl: null } }),
        'performanceScales.get': () => performance,
        'listings.performanceScales': () => performance,
      }),
    })
  }

  beforeEach(() => {
    vi.clearAllMocks()
    clerk.user = { id: 'user' }
    load.mockReturnValue(report)
    canEdit.mockReturnValue(access)
    update.mockReturnValue({ id: report.id })
  })

  it('marks every missing required setting at once, then saves', async () => {
    const user = userEvent.setup()
    open()
    await user.click(await screen.findByRole('button', { name: 'Save changes' }))

    const versionField = screen.getByRole('textbox', { name: 'Version (required)' })
    await waitFor(() => expect(versionField).toHaveAccessibleDescription('Version is required'))
    expect(screen.getByRole('alert')).toHaveTextContent('Cache is required')
    expect(screen.getByRole('radiogroup', { name: /Cache/ })).toHaveAccessibleDescription(
      'Cache is required',
    )
    expect(update).not.toHaveBeenCalled()

    await user.type(versionField, '1.2')
    await user.click(screen.getByRole('radio', { name: 'Off' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(push).toHaveBeenCalledExactlyOnceWith(href))
    expect(toast.success).toHaveBeenCalledExactlyOnceWith(`${label} updated`)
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
    // Back can show this page again, and then the report can be edited once more.
    await waitFor(() => expect(versionField).toBeEnabled())
  })

  it('starts every opening from the saved report', async () => {
    const view = open()
    expect(await screen.findByDisplayValue('Runs well')).toBeInTheDocument()
    view.rerender(null)
    await new Promise((resolve) => setTimeout(resolve))

    load.mockReturnValue({ ...report, notes: 'Saved in the meantime' })
    view.rerender(page)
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
    expect(push).not.toHaveBeenCalled()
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
    open()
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
      throw TRPCClientError.from({ error: { code: -32603, message: 'Not allowed', data: {} } })
    })
    open()
    expect(await screen.findByRole('alert')).toHaveTextContent('Not allowed')
    expect(screen.getByRole('link', { name: 'Back to the report' })).toHaveAttribute('href', href)
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull()
  })

  it('asks a signed-out visitor to sign in', () => {
    clerk.user = null
    open()
    expect(screen.getByText('Sign in to edit a report')).toBeInTheDocument()
    expect(load).not.toHaveBeenCalled()
  })

  it('names the parts that cannot change and leads back without saving', async () => {
    open()
    expect(await screen.findByRole('heading', { name: 'Test game' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', href)
    expect(screen.queryByRole('combobox', { name: 'Game' })).toBeNull()
  })
})
