import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ReportEditButton } from './ReportEditButton'
import { ReportEditNotice } from './ReportEditNotice'
import { type ReportEditAccess } from '../shared/report-edit.schemas'

const PENDING: ReportEditAccess = { canEdit: true, grant: 'pending', remainingMinutes: null }
const REJECTED: ReportEditAccess = { canEdit: false, refusal: 'rejected' }

function button(access: ReportEditAccess | undefined, isError = false) {
  return (
    <ReportEditButton
      accessQuery={{ data: access, isError }}
      renderDialog={(dialog) =>
        dialog.isOpen && (
          <div role="dialog">
            <ReportEditNotice access={dialog.access} />
            <button onClick={dialog.onClose}>Close</button>
          </div>
        )
      }
    />
  )
}

const trigger = () => screen.queryByRole('button', { name: 'Edit report' })

describe('ReportEditButton', () => {
  it.each([
    ['before the access is known', undefined, false],
    ['without access', REJECTED, false],
    ['when the last access check failed', PENDING, true],
  ])('offers no edit %s', (_case, access, isError) => {
    render(button(access, isError))
    expect(trigger()).toBeNull()
  })

  it.each([
    ['the access ends', REJECTED, false, 'A moderator has rejected this report'],
    ['an access check fails', PENDING, true, 'until a moderator has reviewed it'],
  ])('keeps an open dialog when %s', async (_case, access, isError, notice) => {
    const view = render(button(PENDING))
    await userEvent.click(screen.getByRole('button', { name: 'Edit report' }))

    view.rerender(button(access, isError))
    expect(screen.getByRole('dialog')).toHaveTextContent(notice)
    expect(trigger()).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('ReportEditNotice', () => {
  it.each<[ReportEditAccess, string]>([
    [{ canEdit: true, grant: 'moderator', remainingMinutes: null }, 'you are a moderator'],
    [PENDING, 'until a moderator has reviewed it'],
    [{ canEdit: true, grant: 'edit-window', remainingMinutes: 1 }, 'another 1 minute.'],
    [{ canEdit: true, grant: 'edit-window', remainingMinutes: 0 }, 'less than a minute'],
    [{ canEdit: false, refusal: 'window-closed' }, 'no longer save changes'],
  ])('explains %o', (access, text) => {
    render(<ReportEditNotice access={access} />)
    expect(screen.getByRole('status')).toHaveTextContent(text)
  })
})
