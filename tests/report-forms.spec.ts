import superjson from 'superjson'
import { z } from 'zod'
import {
  CreateHandheldReportSchema,
  CreatePcReportSchema,
} from '@/features/reports/create/shared/report-create.schemas'
import { GetCustomFieldDefinitionsByEmulatorSchema } from '@/schemas/customFieldDefinition'
import { CustomFieldType, type CustomFieldDefinition } from '@orm'
import { test, expect } from './fixtures'
import {
  createPendingHandheldListingFixture,
  createPendingPcListingFixture,
  fillAllRequiredCustomFields,
} from './helpers/data-factory'
import { chooseOption, openPicker } from './helpers/pickers'
import type { Page, Request, Route } from '@playwright/test'

const DRIVER_FIELD_ID = '00000000-0000-4000-a000-000000000101'
const GRAPHICS_FIELD_ID = '00000000-0000-4000-a000-000000000102'
const RENDERER_FIELD_ID = '00000000-0000-4000-a000-000000000103'
const CREATED_REPORT_ID = '00000000-0000-4000-a000-000000000104'
const AUTHOR_EMAIL = 'user@emuready.com'

const KINDS = [
  {
    kind: 'Handheld',
    router: 'listings',
    createSchema: CreateHandheldReportSchema,
    requiredFields: ['Game', 'Device', 'Emulator', 'Performance rating'],
    createReport: createPendingHandheldListingFixture,
    chooseHardware: (page: Page) => chooseOption(page, 'Device', 'ROG'),
  },
  {
    kind: 'PC',
    router: 'pcListings',
    createSchema: CreatePcReportSchema,
    requiredFields: ['Game', 'CPU', 'OS version', 'Emulator', 'Performance rating'],
    createReport: createPendingPcListingFixture,
    chooseHardware: async (page: Page) => {
      const surface = await openPicker(page, /^CPU/)
      await surface.getByRole('option').first().click()
      await page.getByLabel('OS Version *').fill('Windows 11')
    },
  },
] as const

type Kind = (typeof KINDS)[number]

const BatchInput = z.record(z.string(), z.unknown())
const BatchOutput = z.array(z.unknown())

function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  return schema.parse(superjson.parse(JSON.stringify(input)))
}

function procedures(url: string): string[] {
  return decodeURIComponent(new URL(url).pathname).split('/').pop()?.split(',') ?? []
}

function success(data: unknown) {
  return { result: { data: superjson.serialize(data) } }
}

const FIELD_DEFAULTS = {
  categoryId: null,
  options: null,
  defaultValue: null,
  placeholder: null,
  rangeMin: null,
  rangeMax: null,
  rangeUnit: null,
  rangeDecimals: null,
  isRequired: true,
  displayOrder: 0,
  categoryOrder: 0,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  category: null,
}

const DRIVER_FIELD = {
  ...FIELD_DEFAULTS,
  id: DRIVER_FIELD_ID,
  name: 'test_driver_version',
  label: 'Driver Version',
  type: CustomFieldType.TEXT,
}

const GRAPHICS_FIELD = {
  ...FIELD_DEFAULTS,
  id: GRAPHICS_FIELD_ID,
  name: 'test_graphics_setting',
  label: 'Graphics Setting',
  type: CustomFieldType.SELECT,
  displayOrder: 1,
  options: [
    { value: 'low', label: 'Low' },
    { value: 'high', label: 'High' },
  ],
}

const RENDERER_FIELD = {
  ...FIELD_DEFAULTS,
  id: RENDERER_FIELD_ID,
  name: 'test_renderer',
  label: 'Renderer',
  type: CustomFieldType.TEXT,
}

type Field = Omit<CustomFieldDefinition, 'emulatorId'>

/** Replaces the settings of the emulators: one list per emulator, in the order they are chosen. */
async function mockSettings(page: Page, settings: Field[][]) {
  const emulatorIds: string[] = []
  await page.route(
    (url) => procedures(url.href).includes('customFieldDefinitions.getByEmulator'),
    async (route) => {
      const url = new URL(route.request().url())
      const index = procedures(url.href).indexOf('customFieldDefinitions.getByEmulator')
      const inputs = BatchInput.parse(JSON.parse(url.searchParams.get('input') ?? '{}'))
      const { emulatorId } = parseInput(GetCustomFieldDefinitionsByEmulatorSchema, inputs[index])
      if (!emulatorIds.includes(emulatorId)) emulatorIds.push(emulatorId)

      const response = await route.fetch()
      const results = BatchOutput.parse(await response.json())
      const fields = settings[emulatorIds.indexOf(emulatorId)] ?? []
      results[index] = success(
        fields.map((field) => ({ ...field, emulatorId, emulator: { name: 'Test Emulator' } })),
      )
      await route.fulfill({ response, json: results })
    },
  )
}

/** Keeps new reports out of the database and answers each one with `respond`. */
async function mockCreate(page: Page, kind: Kind, respond: (route: Route) => Promise<void>) {
  const requests: Request[] = []
  await page.route(
    (url) => procedures(url.href).includes(`${kind.router}.create`),
    async (route) => {
      requests.push(route.request())
      await respond(route)
    },
  )
  return requests
}

function submittedReport(kind: Kind, request: Request) {
  return parseInput(kind.createSchema, BatchInput.parse(request.postDataJSON())['0'])
}

function createButton(page: Page) {
  return page.getByRole('button', { name: 'Create Compatibility Report', exact: true })
}

async function openCreateForm(page: Page, kind: Kind) {
  await page.goto(kind.router === 'listings' ? '/listings/new' : '/pc-listings/new')
  await expect(
    page.getByRole('heading', { name: `Create a ${kind.kind} Compatibility Report` }),
  ).toBeVisible()
}

async function chooseEmulator(page: Page, search: string) {
  await chooseOption(page, 'Emulator', search)
  await expect(page.getByRole('button', { name: 'Change emulator' })).toBeVisible()
  await expect(page.getByText('Loading emulator-specific fields...')).toBeHidden()
}

async function fillReport(page: Page, kind: Kind) {
  await openCreateForm(page, kind)
  await chooseOption(page, 'Game', 'Mario Kart 8 Deluxe')
  await kind.chooseHardware(page)
  await page.getByRole('combobox', { name: 'Performance' }).selectOption({ label: 'Perfect' })
  await chooseEmulator(page, 'Ryujinx')
}

async function answerSettings(page: Page) {
  await page.getByLabel(/Driver Version/).fill('v1.0.0')
  await page.getByRole('combobox', { name: 'Graphics Setting' }).selectOption('high')
}

const EditFormResult = z.object({
  result: z.object({
    data: z.looseObject({ json: z.looseObject({ emulator: z.looseObject({}) }) }),
  }),
})

/** Replaces the settings of the emulator in the edit form. */
async function mockEditSettings(page: Page, kind: Kind, customFieldDefinitions: Field[]) {
  const procedure = `${kind.router}.getForUserEdit`
  await page.route(
    (url) => procedures(url.href).includes(procedure),
    async (route) => {
      const response = await route.fetch()
      const results = BatchOutput.parse(await response.json())
      const index = procedures(route.request().url()).indexOf(procedure)
      const form = EditFormResult.parse(results[index])
      form.result.data.json.emulator.customFieldDefinitions = customFieldDefinitions
      results[index] = form
      await route.fulfill({ response, json: results })
    },
  )
}

async function openEditForm(page: Page, path: string) {
  await page.goto(path)
  await page.getByRole('button', { name: 'Edit report' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: 'Save changes' })).toBeVisible()
  return dialog
}

for (const kind of KINDS) {
  test.describe(`${kind.kind} report create form`, () => {
    test.use({ storageState: 'tests/.auth/user.json' })

    test('keeps the server-rendered page instead of building it again', async ({ page }) => {
      await openCreateForm(page, kind)

      await expect(page.locator('footer')).toHaveCount(1)
    })

    test('shows the errors of an empty form and clears them once fields are filled', async ({
      page,
    }) => {
      const requests = await mockCreate(page, kind, (route) => route.abort())
      await openCreateForm(page, kind)
      await createButton(page).click()

      for (const field of kind.requiredFields) {
        await expect(page.getByText(`${field} is required`, { exact: true })).toBeVisible()
      }
      await expect(
        page.getByRole('heading', { name: 'Please fix the following errors:' }),
      ).toBeVisible()

      await mockSettings(page, [[]])
      await chooseOption(page, 'Game', 'Mario Kart 8 Deluxe')
      await expect(page.getByText('Game is required', { exact: true })).toBeHidden()
      await expect(page.getByText('Emulator is required', { exact: true })).toBeVisible()

      await kind.chooseHardware(page)
      await page.getByRole('combobox', { name: 'Performance' }).selectOption({ label: 'Perfect' })
      await chooseEmulator(page, 'Ryujinx')
      await expect(page.getByText(/ is required/)).toHaveCount(0)
      await expect(
        page.getByRole('heading', { name: 'Please fix the following errors:' }),
      ).toBeHidden()
      expect(requests).toHaveLength(0)
    })

    test('names missing settings and sends nothing until they are answered', async ({ page }) => {
      await mockSettings(page, [[DRIVER_FIELD, GRAPHICS_FIELD]])
      const requests = await mockCreate(page, kind, (route) => route.abort())
      await fillReport(page, kind)
      await expect(page.getByRole('combobox', { name: 'Graphics Setting' })).toHaveValue('')
      await createButton(page).click()

      const summary = page.getByRole('listitem')
      for (const label of ['Driver Version', 'Graphics Setting']) {
        await expect(page.getByText(`${label} is required`, { exact: true })).toBeVisible()
        await expect(summary.filter({ hasText: `${label}: ${label} is required` })).toBeVisible()
      }
      expect(requests).toHaveLength(0)

      await answerSettings(page)
      await expect(page.getByText(/ is required/)).toHaveCount(0)
      await createButton(page).click()
      await expect.poll(() => requests.length).toBe(1)
      expect(submittedReport(kind, requests[0]).customFieldValues).toEqual([
        { customFieldDefinitionId: DRIVER_FIELD_ID, value: 'v1.0.0' },
        { customFieldDefinitionId: GRAPHICS_FIELD_ID, value: 'high' },
      ])
    })

    test('blocks the button while the report is sent and frees it after an error', async ({
      page,
    }) => {
      await mockSettings(page, [[]])
      const answer = Promise.withResolvers<void>()
      const requests = await mockCreate(page, kind, async (route) => {
        await answer.promise
        await route.abort()
      })
      await fillReport(page, kind)
      await expect(page.getByRole('heading', { name: /Emulator-Specific Details/ })).toHaveCount(0)
      await createButton(page).click()

      const sending = page.locator('form').getByRole('button', { name: 'Loading...' })
      await expect(sending).toBeDisabled()
      answer.resolve()
      await expect(createButton(page)).toBeEnabled()
      expect(requests).toHaveLength(1)
      expect(submittedReport(kind, requests[0]).customFieldValues).toEqual([])
    })

    test('offers the settings of the last report and fills them in', async ({ page }) => {
      await mockSettings(page, [[DRIVER_FIELD, GRAPHICS_FIELD]])
      const userResponse = page.waitForResponse((response) =>
        procedures(response.url()).includes('users.me'),
      )
      await mockCreate(page, kind, async (route) => {
        const response = await userResponse
        const results = z
          .array(z.object({ result: z.object({ data: z.unknown() }) }))
          .parse(await response.json())
        const me = results[procedures(response.url()).indexOf('users.me')].result.data
        const { id } = parseInput(z.object({ id: z.uuid() }), me)
        const { emulatorId } = submittedReport(kind, route.request())
        await route.fulfill({
          json: [success({ id: CREATED_REPORT_ID, authorId: id, emulatorId })],
        })
      })
      await fillReport(page, kind)
      await expect(page.getByRole('button', { name: 'Use last settings' })).toHaveCount(0)
      await answerSettings(page)
      await createButton(page).click()
      await expect(page).toHaveURL(new RegExp(`/${CREATED_REPORT_ID}$`))

      await fillReport(page, kind)
      await expect(page.getByLabel(/Driver Version/)).toHaveValue('')
      await page.getByRole('button', { name: 'Use last settings' }).click()

      await expect(page.getByLabel(/Driver Version/)).toHaveValue('v1.0.0')
      await expect(page.getByRole('combobox', { name: 'Graphics Setting' })).toHaveValue('high')
      await expect(page.getByRole('button', { name: 'Use last settings' })).toBeHidden()
    })

    test('drops the answers when another emulator is chosen', async ({ page }) => {
      await mockSettings(page, [[DRIVER_FIELD, GRAPHICS_FIELD], [RENDERER_FIELD]])
      const requests = await mockCreate(page, kind, (route) => route.abort())
      await fillReport(page, kind)
      await answerSettings(page)

      await page.getByRole('button', { name: 'Change emulator' }).click()
      await chooseEmulator(page, 'Citron')
      await expect(page.getByLabel(/Driver Version/)).toHaveCount(0)
      await expect(page.getByLabel(/Renderer/)).toHaveValue('')
      await createButton(page).click()
      await expect(page.getByText('Renderer is required', { exact: true })).toBeVisible()
      expect(requests).toHaveLength(0)

      await page.getByLabel(/Renderer/).fill('Vulkan')
      await createButton(page).click()
      await expect.poll(() => requests.length).toBe(1)
      expect(submittedReport(kind, requests[0]).customFieldValues).toEqual([
        { customFieldDefinitionId: RENDERER_FIELD_ID, value: 'Vulkan' },
      ])
    })
  })

  test.describe(`${kind.kind} report edit form`, () => {
    test.use({ storageState: 'tests/.auth/user.json' })

    test('shows the errors of an edit and clears them once fields are filled', async ({ page }) => {
      const report = await kind.createReport(AUTHOR_EMAIL)
      await mockEditSettings(page, kind, [DRIVER_FIELD])
      const updates: Request[] = []
      await page.route(
        (url) => procedures(url.href).includes(`${kind.router}.update`),
        async (route) => {
          updates.push(route.request())
          await route.abort()
        },
      )
      const dialog = await openEditForm(page, report.path)
      const save = dialog.getByRole('button', { name: 'Save changes' })
      const summary = dialog.getByRole('heading', { name: 'Please fix the following errors:' })
      await save.click()

      await expect(dialog.getByText('Driver Version is required', { exact: true })).toBeVisible()
      await expect(summary).toBeVisible()
      await dialog.getByLabel(/Driver Version/).fill('v1.0.0')
      await expect(dialog.getByText(/ is required/)).toHaveCount(0)
      await expect(summary).toBeHidden()

      if (kind.router === 'pcListings') {
        const memory = dialog.getByLabel('RAM (GB) *')
        await memory.fill('0')
        await expect(dialog.getByText('Memory size is required', { exact: true })).toBeVisible()
        await memory.fill('32')
        await expect(dialog.getByText('Memory size is required', { exact: true })).toBeHidden()
      }
      expect(updates).toHaveLength(0)
    })

    test('blocks the button while an edit is saved and shows the change', async ({ page }) => {
      const report = await kind.createReport(AUTHOR_EMAIL)
      const saving = Promise.withResolvers<void>()
      await page.route(
        (url) => procedures(url.href).includes(`${kind.router}.update`),
        async (route) => {
          await saving.promise
          await route.continue()
        },
      )
      const dialog = await openEditForm(page, report.path)
      await fillAllRequiredCustomFields(page)
      await dialog.getByPlaceholder('Describe how the game runs...').fill('Runs well after an edit')
      await dialog.getByRole('button', { name: 'Save changes' }).click()

      await expect(dialog.getByRole('button', { name: 'Loading...' })).toBeDisabled()
      saving.resolve()
      await expect(dialog).toBeHidden()
      await expect(page.getByText('Runs well after an edit')).toBeVisible()
    })
  })
}
