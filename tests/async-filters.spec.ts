import { expect } from '@playwright/test'
import { createPrismaClient } from '@/server/prisma-client'
import { ApprovalStatus } from '@orm'
import { test } from './fixtures'
import { closePicker, getPicker, openPicker } from './helpers/pickers'
import type { Page } from '@playwright/test'

async function getAsyncFilterFixtures() {
  const prisma = createPrismaClient()

  try {
    const device = await prisma.device.findFirst({
      where: {
        listings: { some: { status: ApprovalStatus.APPROVED } },
        soc: { isNot: null },
      },
      orderBy: [{ brand: { name: 'asc' } }, { modelName: 'asc' }],
      select: {
        id: true,
        modelName: true,
        brand: { select: { name: true } },
        soc: { select: { id: true, name: true, manufacturer: true } },
      },
    })
    if (!device) throw new Error('Expected an approved handheld report device fixture')
    if (!device.soc) throw new Error('Expected handheld device fixture to have an SoC')

    const cpu = await prisma.cpu.findFirst({
      where: { pcListings: { some: { status: ApprovalStatus.APPROVED } } },
      orderBy: [{ brand: { name: 'asc' } }, { modelName: 'asc' }],
      select: {
        id: true,
        modelName: true,
        brand: { select: { name: true } },
      },
    })
    if (!cpu) throw new Error('Expected an approved PC report CPU fixture')

    const gpu =
      (await prisma.gpu.findFirst({
        where: { pcListings: { some: { status: ApprovalStatus.APPROVED } } },
        orderBy: [{ brand: { name: 'asc' } }, { modelName: 'asc' }],
        select: {
          id: true,
          modelName: true,
          brand: { select: { name: true } },
        },
      })) ??
      (await prisma.gpu.findFirst({
        orderBy: [{ brand: { name: 'asc' } }, { modelName: 'asc' }],
        select: {
          id: true,
          modelName: true,
          brand: { select: { name: true } },
        },
      }))
    if (!gpu) throw new Error('Expected a GPU fixture')

    return {
      device: {
        label: `${device.brand.name} ${device.modelName}`,
        searchTerm: device.modelName,
        procedure: 'devices.options',
      },
      soc: {
        label: `${device.soc.manufacturer} ${device.soc.name}`,
        searchTerm: device.soc.name,
        procedure: 'socs.options',
      },
      cpu: {
        label: `${cpu.brand.name} ${cpu.modelName}`,
        searchTerm: cpu.modelName,
        procedure: 'cpus.options',
      },
      gpu: {
        label: `${gpu.brand.name} ${gpu.modelName}`,
        searchTerm: gpu.modelName,
        procedure: 'gpus.options',
      },
    }
  } finally {
    await prisma.$disconnect()
  }
}

type AsyncFilterFixtures = Awaited<ReturnType<typeof getAsyncFilterFixtures>>

async function waitForListingsTableIdle(page: Page) {
  const tableBody = page.locator('table tbody').first()
  const firstRow = page.locator('table tbody tr').first()
  const noListingsMessage = page.getByText(/no listings found|no results|empty|nothing found/i)

  await expect(firstRow.or(noListingsMessage)).toBeVisible()
  if (await tableBody.isVisible()) {
    await expect(tableBody).not.toHaveClass(/opacity-50/)
  }
}

async function selectAsyncFilterOption(
  page: Page,
  filterName: string,
  fixture: AsyncFilterFixtures[keyof AsyncFilterFixtures],
  expectedParam: string,
) {
  const surface = await openPicker(page, filterName)
  const searchResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/trpc/') &&
      response.url().includes(fixture.procedure) &&
      response.url().includes(encodeURIComponent(fixture.searchTerm)),
  )
  await surface.getByRole('combobox').fill(fixture.searchTerm)
  const response = await searchResponse
  expect(response.ok(), `${fixture.procedure} returned status ${response.status()}`).toBe(true)

  const option = surface.getByRole('option', { name: fixture.label, exact: true })
  await expect(option).toHaveCount(1)
  await option.click()
  await expect(option).toHaveAttribute('aria-selected', 'true')
  await expect(page).toHaveURL(new RegExp(`[?&]${expectedParam}=`))

  await closePicker(surface)
  await expect(getPicker(page, filterName)).toContainText(fixture.label)
}

test.describe('Async listing filters', () => {
  test('applies and restores handheld Device and SoC filters', async ({ page }) => {
    const fixtures = await getAsyncFilterFixtures()

    await page.goto('/listings', { waitUntil: 'domcontentloaded' })
    await waitForListingsTableIdle(page)

    await selectAsyncFilterOption(page, 'Devices', fixtures.device, 'deviceIds')
    await selectAsyncFilterOption(page, 'SoCs', fixtures.soc, 'socIds')

    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitForListingsTableIdle(page)

    await expect(getPicker(page, 'Devices')).toContainText(fixtures.device.label)
    await expect(getPicker(page, 'SoCs')).toContainText(fixtures.soc.label)
    await expect(page.getByText(/devices: 1 selected/i)).toBeVisible()
    await expect(page.getByText(/socs: 1 selected/i)).toBeVisible()
  })

  test('applies and restores PC CPU and GPU filters', async ({ page }) => {
    const fixtures = await getAsyncFilterFixtures()

    await page.goto('/pc-listings', { waitUntil: 'domcontentloaded' })
    await waitForListingsTableIdle(page)

    await selectAsyncFilterOption(page, 'CPUs', fixtures.cpu, 'cpuIds')
    await selectAsyncFilterOption(page, 'GPUs', fixtures.gpu, 'gpuIds')

    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitForListingsTableIdle(page)

    await expect(getPicker(page, 'CPUs')).toContainText(fixtures.cpu.label)
    await expect(getPicker(page, 'GPUs')).toContainText(fixtures.gpu.label)
    await expect(page.getByText(/cpus: 1 selected/i)).toBeVisible()
    await expect(page.getByText(/gpus: 1 selected/i)).toBeVisible()
  })
})
