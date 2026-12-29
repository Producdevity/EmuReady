import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'
import { CustomFieldType } from '@orm'
import { ReportSettings } from './ReportSettings'

function setting(label: string, value: unknown, defaultValue: unknown, category = 'Graphics') {
  return {
    id: label,
    value,
    customFieldDefinition: {
      id: `field-${label}`,
      name: label.toLowerCase(),
      options: null,
      rangeUnit: null,
      rangeDecimals: null,
      categoryOrder: 0,
      displayOrder: 0,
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
})

it('starts with the changed settings and their defaults, and shows all on request', async () => {
  const user = userEvent.setup()
  render(<ReportSettings fieldValues={settings} />)

  expect(screen.getByText('Default: Normal')).toBeInTheDocument()
  expect(screen.getByText('The other setting has its default value.')).toBeInTheDocument()
  expect(screen.queryByText('VSync')).not.toBeInTheDocument()

  await user.click(screen.getByRole('radio', { name: /All/ }))

  expect(screen.getByText('VSync')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'System' })).toBeInTheDocument()
})

it('says so when no setting was changed', async () => {
  render(<ReportSettings fieldValues={[setting('VSync', true, true)]} />)

  expect(screen.getByText('The setting has its default value.')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('radio', { name: /All/ }))

  expect(screen.getByText('VSync')).toBeInTheDocument()
})

it('leaves out what the page shows as a detail of the report', () => {
  const version = setting('Emulator version', '0.0.4', null)
  version.customFieldDefinition.name = 'emulator_version'
  const { container } = render(<ReportSettings fieldValues={[version]} />)

  expect(container).toBeEmptyDOMElement()
})

it('copies the shown settings as text', async () => {
  const user = userEvent.setup()
  render(<ReportSettings fieldValues={settings} />)

  await user.click(screen.getByRole('button', { name: 'Copy settings' }))

  expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument()
  expect(await navigator.clipboard.readText()).toBe(
    'Graphics\nAccuracy: Extreme\n\nSystem\nShader cache: Off',
  )
})
