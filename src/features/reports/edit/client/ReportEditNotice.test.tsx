import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { ReportEditNotice } from './ReportEditNotice'

const PENDING: ReportEditAccess = { canEdit: true, grant: 'pending', remainingMinutes: null }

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
