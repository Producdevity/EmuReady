import { expect } from '@playwright/test'
import { createPrismaClient } from '@/server/prisma-client'
import { ApprovalStatus } from '@orm'
import { test } from './fixtures'
import {
  chooseFilterOption,
  closeFilterPanel,
  getFilterRow,
  openFilterPanel,
} from './helpers/filters'
import type { Page } from '@playwright/test'

async function getOptionNames() {
  const prisma = createPrismaClient()

  try {
    const device = await prisma.device.findFirst({
      where: {
        listings: { some: { status: ApprovalStatus.APPROVED } },
        soc: { isNot: null },
      },
      orderBy: [{ brand: { name: 'asc' } }, { modelName: 'asc' }],
      select: {
        modelName: true,
        brand: { select: { name: true } },
        soc: { select: { name: true, manufacturer: true } },
      },
    })
    if (!device) throw new Error('Expected an approved handheld report device fixture')
    if (!device.soc) throw new Error('Expected handheld device fixture to have an SoC')

    const pcReport = await prisma.pcListing.findFirst({
      where: { status: ApprovalStatus.APPROVED, gpu: { isNot: null } },
      orderBy: { createdAt: 'desc' },
      select: {
        cpu: { select: { modelName: true, brand: { select: { name: true } } } },
        gpu: { select: { modelName: true, brand: { select: { name: true } } } },
      },
    })
    if (!pcReport?.gpu) throw new Error('Expected an approved PC report with a graphics card')
    const { cpu, gpu } = pcReport

    return {
      device: `${device.brand.name} ${device.modelName}`,
      chip: device.soc.name,
      cpu: `${cpu.brand.name} ${cpu.modelName}`,
      gpu: `${gpu.brand.name} ${gpu.modelName}`,
    }
  } finally {
    await prisma.$disconnect()
  }
}

interface FilterChoice {
  filter: string
  tab?: string
  /** The full name of the option. */
  option: string
  param: string
}

async function chooseAndRestore(page: Page, choices: FilterChoice[]) {
  for (const { filter, tab, option, param } of choices) {
    const panel = await openFilterPanel(page, filter)
    if (tab) await panel.getByRole('tab', { name: tab }).click()
    await chooseFilterOption(panel, option)
    await expect(page).toHaveURL(new RegExp(`[?&]${param}=`))
    await closeFilterPanel(panel)
  }

  await page.reload({ waitUntil: 'domcontentloaded' })

  for (const { filter, option } of choices) {
    await expect(getFilterRow(page, filter)).toContainText(option)
  }
}

test.describe('Report filters in the address', () => {
  test('restores a device and a chip', async ({ page }) => {
    const { device, chip } = await getOptionNames()
    await page.goto('/listings', { waitUntil: 'domcontentloaded' })

    await chooseAndRestore(page, [
      { filter: 'Device or chip', tab: 'Devices', option: device, param: 'deviceIds' },
      { filter: 'Device or chip', tab: 'Chips', option: chip, param: 'socIds' },
    ])
  })

  test('restores a processor and a graphics card', async ({ page }) => {
    const { cpu, gpu } = await getOptionNames()
    await page.goto('/pc-listings', { waitUntil: 'domcontentloaded' })

    await chooseAndRestore(page, [
      { filter: 'Processor', option: cpu, param: 'cpuIds' },
      { filter: 'Graphics card', option: gpu, param: 'gpuIds' },
    ])
  })
})
