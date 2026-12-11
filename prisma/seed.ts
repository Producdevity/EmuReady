import { createPrismaClient } from '@/server/prisma-client'
import azaharCustomFieldsSeeder from './seeders/azaharCustomFieldsSeeder'
import clearTestDataSeeder from './seeders/clearTestDataSeeder'
import cpuSeeder from './seeders/cpuSeeder'
import customFieldConfigsSeeder from './seeders/customFieldConfigsSeeder'
import customFieldTemplatesSeeder from './seeders/customFieldTemplatesSeeder'
import devicesSeeder from './seeders/devicesSeeder'
import edenCustomFieldsSeeder from './seeders/edenCustomFieldsSeeder'
import emulatorsSeeder from './seeders/emulatorsSeeder'
import gamenativeCustomFieldsSeeder from './seeders/gamenativeCustomFieldsSeeder'
import gamesSeeder from './seeders/gamesSeeder'
import gpuSeeder from './seeders/gpuSeeder'
import listingsSeeder from './seeders/listingsSeeder'
import pcListingsSeeder from './seeders/pcListingsSeeder'
import performanceScalesSeeder from './seeders/performanceScalesSeeder'
import permissionsSeeder from './seeders/permissionsSeeder'
import socSeeder from './seeders/socSeeder'
import systemsSeeder from './seeders/systemsSeeder'
import userModerationFixturesSeeder from './seeders/userModerationFixturesSeeder'
import usersSeeder, { refuseLiveClerkKey } from './seeders/usersSeeder'
import { assertSeedableDatabase } from './seedTarget'
import { batchOperations } from '../src/server/utils/transactions'

const prisma = createPrismaClient()

const SEED_OPTIONS = [
  '--clear',
  '--clear-test-data',
  '--socs-only',
  '--devices-only',
  '--emulators-only',
  '--custom-fields-only',
  '--pc-listings-only',
  '--cpus-only',
  '--gpus-only',
  '--custom-field-configs-only',
  '--dry-run',
]

async function clearDb() {
  console.warn('🗑️ Clearing database...')
  console.warn('I hope you know what you are doing 😅')

  const deleteOperations = [
    () => prisma.vote.deleteMany(),
    () => prisma.commentVote.deleteMany(),
    () => prisma.comment.deleteMany(),
    () => prisma.listingCustomFieldValue.deleteMany(),
    () => prisma.pcListingCustomFieldValue.deleteMany(),
    () => prisma.listing.deleteMany(),
    () => prisma.pcListing.deleteMany(),
    () => prisma.customFieldDefinition.deleteMany(),
    () => prisma.customFieldTemplateField.deleteMany(),
    () => prisma.customFieldTemplate.deleteMany(),
    () => prisma.performanceScale.deleteMany(),
    () => prisma.device.deleteMany(),
    () => prisma.cpu.deleteMany(),
    () => prisma.gpu.deleteMany(),
    () => prisma.soC.deleteMany(),
    () => prisma.emulator.deleteMany(),
    () => prisma.game.deleteMany(),
    () => prisma.system.deleteMany(),
    () => prisma.deviceBrand.deleteMany(),
    () => prisma.permissionActionLog.deleteMany(),
    () => prisma.rolePermission.deleteMany(),
    () => prisma.permission.deleteMany(),
  ]

  const result = await batchOperations(deleteOperations, {
    batchSize: 5,
    parallel: false,
    stopOnError: true,
  })

  console.log(`✅ Deleted ${result.successCount} tables, ${result.errorCount} errors`)
}

async function main() {
  assertSeedableDatabase(process.env.DATABASE_URL, process.env.SEED_REMOTE_DATABASE)

  const args = process.argv.slice(2)
  const unknownOptions = args.filter((arg) => !SEED_OPTIONS.includes(arg))
  if (unknownOptions.length > 0) {
    throw new Error(
      `Unknown seed option: ${unknownOptions.join(', ')}. Supported options: ${SEED_OPTIONS.join(', ')}`,
    )
  }
  const clearDbArg = args.includes('--clear')
  const clearDbTestDataArg = args.includes('--clear-test-data')
  const seedSocsOnly = args.includes('--socs-only')
  const seedDevicesOnly = args.includes('--devices-only')
  const seedEmulatorsOnly = args.includes('--emulators-only')
  const seedCustomFieldsOnly = args.includes('--custom-fields-only')
  const seedPcListingsOnly = args.includes('--pc-listings-only')
  const seedCpusOnly = args.includes('--cpus-only')
  const seedGpusOnly = args.includes('--gpus-only')
  const seedCustomFieldConfigsOnly = args.includes('--custom-field-configs-only')
  const dryRun = args.includes('--dry-run')

  if (dryRun && !seedCustomFieldConfigsOnly) {
    throw new Error('--dry-run is only supported with --custom-field-configs-only')
  }

  if (seedCustomFieldConfigsOnly) {
    const { host, pathname } = new URL(process.env.DATABASE_URL ?? '')
    console.info(`Syncing emulator custom field configurations on ${host}${pathname}`)
    await customFieldConfigsSeeder(prisma, { dryRun })
    return
  }

  if (clearDbTestDataArg) {
    console.info('🧹 Clearing test data only...')
    try {
      await clearTestDataSeeder(prisma)
      console.info('✅ Test data cleared successfully!')
    } catch (error) {
      console.error('❌ Error clearing test data:', error)
      throw error
    } finally {
      await prisma.$disconnect()
    }
    return
  }

  if (seedSocsOnly) {
    console.info('🌱 Seeding SoCs only...')
    try {
      await socSeeder(prisma)
      console.info('✅ SoCs seeded successfully!')
    } catch (error) {
      console.error('❌ Error seeding SoCs:', error)
      throw error
    } finally {
      await prisma.$disconnect()
    }
    return
  }

  if (seedDevicesOnly) {
    console.info('🌱 Seeding devices only...')
    try {
      await devicesSeeder(prisma)
      console.info('✅ Devices seeded successfully!')
    } catch (error) {
      console.error('❌ Error seeding devices:', error)
      throw error
    } finally {
      await prisma.$disconnect()
    }
    return
  }

  if (seedEmulatorsOnly) {
    console.info('🌱 Seeding emulators only...')
    try {
      await emulatorsSeeder(prisma)
      console.info('✅ Emulators seeded successfully!')
    } catch (error) {
      console.error('❌ Error seeding emulators:', error)
      throw error
    } finally {
      await prisma.$disconnect()
    }
    return
  }

  if (seedCustomFieldsOnly) {
    console.info('🌱 Seeding custom fields only...')
    try {
      await customFieldTemplatesSeeder(prisma)
      await azaharCustomFieldsSeeder(prisma)
      await edenCustomFieldsSeeder(prisma)
      await gamenativeCustomFieldsSeeder(prisma)
      await customFieldConfigsSeeder(prisma)
      console.info('✅ Custom fields seeded successfully!')
    } catch (error) {
      console.error('❌ Error seeding custom fields:', error)
      throw error
    } finally {
      await prisma.$disconnect()
    }
    return
  }

  if (seedCpusOnly) {
    console.info('🌱 Seeding CPUs only...')
    try {
      await cpuSeeder(prisma)
      console.info('✅ CPUs seeded successfully!')
    } catch (error) {
      console.error('❌ Error seeding CPUs:', error)
      throw error
    } finally {
      await prisma.$disconnect()
    }
    return
  }

  if (seedPcListingsOnly) {
    console.info('🌱 Seeding PC listings only...')
    try {
      await pcListingsSeeder(prisma)
      console.info('✅ PC listings seeded successfully!')
    } catch (error) {
      console.error('❌ Error seeding PC listings:', error)
      throw error
    } finally {
      await prisma.$disconnect()
    }
    return
  }

  if (seedGpusOnly) {
    console.info('🌱 Seeding GPUs only...')
    try {
      await gpuSeeder(prisma)
      console.info('✅ GPUs seeded successfully!')
    } catch (error) {
      console.error('❌ Error seeding GPUs:', error)
      throw error
    } finally {
      await prisma.$disconnect()
    }
    return
  }

  refuseLiveClerkKey()

  if (clearDbArg) {
    console.warn('🗑️ Clearing database...')
    console.warn('I hope you know what you are doing 😅')

    await clearDb()

    console.info('✅ Database cleared!')
  }

  console.info('🌱 Starting database seed...')

  try {
    await permissionsSeeder(prisma)
    await performanceScalesSeeder(prisma)
    await systemsSeeder(prisma)
    await emulatorsSeeder(prisma)
    await usersSeeder(prisma)
    await userModerationFixturesSeeder(prisma)
    await azaharCustomFieldsSeeder(prisma)
    await edenCustomFieldsSeeder(prisma)
    await gamenativeCustomFieldsSeeder(prisma)
    await customFieldConfigsSeeder(prisma)
    await customFieldTemplatesSeeder(prisma)
    await socSeeder(prisma)
    await cpuSeeder(prisma)
    await gpuSeeder(prisma)
    await devicesSeeder(prisma)
    await gamesSeeder(prisma)
    await listingsSeeder(prisma)
    await pcListingsSeeder(prisma)

    console.info('✅ Database seeded successfully!')
  } catch (error) {
    console.error('❌ Error seeding database:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
