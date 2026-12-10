import { Prisma, type PrismaClient } from '@orm/client'

export interface CustomFieldCategorySeed {
  name: string
  displayOrder: number
}

export async function syncCustomFieldCategories(
  prisma: PrismaClient,
  emulatorId: string,
  categories: readonly CustomFieldCategorySeed[],
) {
  const categoryIdByName = new Map<string, string>()

  for (const category of categories) {
    const syncedCategory = await prisma.customFieldCategory.upsert({
      where: {
        emulatorId_name: {
          emulatorId,
          name: category.name,
        },
      },
      create: {
        emulatorId,
        name: category.name,
        displayOrder: category.displayOrder,
      },
      update: {
        displayOrder: category.displayOrder,
      },
      select: {
        id: true,
        name: true,
      },
    })

    categoryIdByName.set(syncedCategory.name, syncedCategory.id)
  }

  return categoryIdByName
}

/** Deletes fields that left the seed. Fields with saved report values stay, because deleting them deletes the values. */
export async function removeUnusedCustomFields(
  prisma: PrismaClient,
  emulatorId: string,
  seededNames: string[],
) {
  const unseeded = { emulatorId, name: { notIn: seededNames } }
  // The lock keeps reports from saving a value to a field between the check and the deletion.
  const [, removed] = await prisma.$transaction([
    prisma.$queryRaw(
      Prisma.sql`
        SELECT "id" FROM "CustomFieldDefinition"
        WHERE "emulatorId" = ${emulatorId} AND "name" <> ALL(${seededNames})
        FOR UPDATE
      `,
    ),
    prisma.customFieldDefinition.deleteMany({
      where: { ...unseeded, listingValues: { none: {} }, pcListingValues: { none: {} } },
    }),
  ])
  const kept = await prisma.customFieldDefinition.findMany({
    where: unseeded,
    select: { name: true },
  })
  if (kept.length > 0) {
    console.warn(
      `Kept custom fields that reports still use: ${kept.map((field) => field.name).join(', ')}`,
    )
  }
  return removed.count
}
