import { type PrismaClient } from '@orm/client'
import { sampleComments, sampleNotes } from './listingsSeeder'

const SEEDED_LISTING_NOTES = Object.values(sampleNotes).flat()

async function clearTestDataSeeder(prisma: PrismaClient) {
  console.info('🧹 Clearing test data created by listingsSeeder...')

  try {
    const seededListings = await prisma.listing.findMany({
      where: { notes: { in: SEEDED_LISTING_NOTES } },
      select: {
        id: true,
        notes: true,
        game: { select: { title: true } },
        device: {
          select: {
            brand: { select: { name: true } },
            modelName: true,
          },
        },
        emulator: { select: { name: true } },
      },
    })

    if (seededListings.length === 0) {
      console.info('✅ No seeded listings found to delete.')
      return
    }

    console.info(`🔍 Found ${seededListings.length} seeded listings to delete:`)
    seededListings.forEach((listing) => {
      console.info(
        `   - ${listing.game.title} on ${listing.device.brand.name} ${listing.device.modelName} (${listing.emulator.name})`,
      )
    })

    const listingIds = seededListings.map((listing) => listing.id)

    const deletedVotes = await prisma.vote.deleteMany({
      where: { listingId: { in: listingIds } },
    })

    console.info(`🗳️  Deleted ${deletedVotes.count} votes`)

    const seededComments = await prisma.comment.findMany({
      where: {
        listingId: { in: listingIds },
        content: { in: sampleComments },
      },
      select: { id: true },
    })

    if (seededComments.length > 0) {
      const commentIds = seededComments.map((comment) => comment.id)

      const deletedCommentVotes = await prisma.commentVote.deleteMany({
        where: { commentId: { in: commentIds } },
      })

      console.info(`🗳️  Deleted ${deletedCommentVotes.count} comment votes`)

      const deletedComments = await prisma.comment.deleteMany({
        where: { id: { in: commentIds } },
      })

      console.info(`💬 Deleted ${deletedComments.count} comments`)
    }

    const deletedCustomFieldValues = await prisma.listingCustomFieldValue.deleteMany({
      where: { listingId: { in: listingIds } },
    })

    console.info(`🔧 Deleted ${deletedCustomFieldValues.count} custom field values`)

    const deletedListings = await prisma.listing.deleteMany({
      where: { id: { in: listingIds } },
    })

    console.info(`📝 Deleted ${deletedListings.count} listings`)

    console.info('✅ Test data cleanup completed successfully!')
    console.info(`📊 Summary:`)
    console.info(`   📝 ${deletedListings.count} listings deleted`)
    console.info(`   👍 ${deletedVotes.count} votes deleted`)
    console.info(`   💬 ${seededComments.length} comments deleted`)
    console.info(`   🔧 ${deletedCustomFieldValues.count} custom field values deleted`)
  } catch (error) {
    console.error('❌ Error during test data cleanup:', error)
    throw error
  }
}

export default clearTestDataSeeder
