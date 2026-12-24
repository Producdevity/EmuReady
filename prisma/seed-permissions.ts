import { createPrismaClient } from '@/server/prisma-client'
import { permissionsSeederAddOnly } from './seeders/permissionsSeeder'

/** Only adds missing permissions and role links, so it is safe on production. */
async function main() {
  const prisma = createPrismaClient()
  try {
    await permissionsSeederAddOnly(prisma)
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
