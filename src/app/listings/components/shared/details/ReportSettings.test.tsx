import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { copyToClipboard } from '@/utils/copyToClipboard'
import { CustomFieldType } from '@orm'
import { ReportSettings } from './ReportSettings'

vi.mock('@/utils/copyToClipboard', () => ({ copyToClipboard: vi.fn() }))

function setting(label: string, value: unknown, defaultValue: unknown, category = 'Graphics') {
  return {
    id: label,
    value,
    customFieldDefinition: {
      type: typeof value === 'boolean' ? CustomFieldType.BOOLEAN : CustomFieldType.TEXT,
      label,
      defaultValue,
      categoryId: category,
      category: { id: category, name: category, displayOrder: 0 },
    },
  }
}

const settings = [
  setting('Accuracy', 'Extreme', 'Normal'),
  setting('VSync', true, true),
  setting('Shader cache', false, true, 'System'),
]

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
})

it('starts with the changed settings and shows the rest on request', async () => {
  const user = userEvent.setup()
  render(<ReportSettings fieldValues={settings} />)

  expect(screen.getByRole('heading', { name: '2 changed settings' })).toBeInTheDocument()
  expect(screen.queryByText('VSync')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Show all 3' }))

  expect(screen.getByRole('heading', { name: 'All 3 settings' })).toBeInTheDocument()
  expect(screen.getByText('VSync')).toBeInTheDocument()
  expect(screen.getAllByText('(changed)', { exact: false })).toHaveLength(2)
})

it('shows every setting when none was changed', () => {
  render(<ReportSettings fieldValues={[setting('VSync', true, true)]} />)

  expect(screen.getByRole('heading', { name: '1 setting' })).toBeInTheDocument()
  expect(screen.getByText('VSync')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Show/ })).not.toBeInTheDocument()
})

it('copies the shown settings as text', async () => {
  render(<ReportSettings fieldValues={settings} />)

  await userEvent.click(screen.getByRole('button', { name: 'Copy settings' }))

  expect(copyToClipboard).toHaveBeenCalledExactlyOnceWith(
    'Graphics\nAccuracy: Extreme\n\nSystem\nShader cache: Off',
    'settings',
  )
})
