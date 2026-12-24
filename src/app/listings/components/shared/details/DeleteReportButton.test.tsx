import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import toast from '@/lib/toast'
import { createApiWrapper } from '@/test/api'
import { ApprovalStatus } from '@orm'
import { DeleteReportButton } from './DeleteReportButton'

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const reportId = '00000000-0000-4000-a000-000000000001'
const author = { id: 'author', permissions: [] }

describe.each([
  { reportType: 'handheld' as const, path: 'listings.delete' },
  { reportType: 'pc' as const, path: 'pcListings.delete' },
])('an author deleting their own $reportType report', (kind) => {
  const remove = vi.fn<(input: unknown) => unknown>()
  const onDeleted = vi.fn()

  beforeEach(() => {
    remove.mockReset().mockReturnValue({ id: reportId })
    onDeleted.mockReset()
    vi.mocked(toast.success).mockClear()
  })

  function renderButton(status: ApprovalStatus) {
    render(
      <ConfirmDialogProvider>
        <DeleteReportButton
          reportType={kind.reportType}
          report={{
            id: reportId,
            authorId: author.id,
            status,
            game: { title: 'Test Game' },
            emulator: { name: 'Eden' },
            author: { name: 'Report Author' },
          }}
          viewer={author}
          onDeleted={onDeleted}
        />
      </ConfirmDialogProvider>,
      { wrapper: createApiWrapper({ [kind.path]: remove }) },
    )
  }

  it('asks first, then deletes without a reason and without an undo', async () => {
    const user = userEvent.setup()
    renderButton(ApprovalStatus.PENDING)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(remove).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(onDeleted).toHaveBeenCalledOnce())
    expect(remove).toHaveBeenCalledExactlyOnceWith({ id: reportId })
    expect(toast.success).toHaveBeenCalledExactlyOnceWith('Compatibility Report deleted')
  })

  it('offers nothing once the report is approved', () => {
    renderButton(ApprovalStatus.APPROVED)
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })
})
