import { revalidatePath, revalidateTag } from 'next/cache'
import { clearHardwareResultCaches } from '@/server/utils/cache/instances'

interface ReportSeoFields {
  id: string
  gameId: string
  emulatorId: string
}

export type ReportSeoTarget =
  | (ReportSeoFields & { reportType: 'handheld'; deviceId: string })
  | (ReportSeoFields & { reportType: 'pc'; cpuId: string; gpuId: string | null })

export async function invalidateGame(gameId: string) {
  const startTime = performance.now()

  try {
    revalidatePath(`/games/${gameId}`)
    revalidateTag(`game-${gameId}`, 'max')
  } catch (error) {
    console.error(`Failed to revalidate game path: ${gameId}`, error)
  }

  const duration = performance.now() - startTime
  if (duration > 100) {
    console.warn(`[SEO] Slow cache invalidation for game ${gameId}: ${duration.toFixed(2)}ms`)
  }
}

async function invalidateListing(listingId: string) {
  try {
    revalidatePath(`/listings/${listingId}`)
    revalidateTag(`listing-${listingId}`, 'max')
  } catch (error) {
    console.error(`Failed to revalidate handheld report path: ${listingId}`, error)
  }
}

export async function invalidatePcListing(pcListingId: string) {
  try {
    revalidatePath(`/pc-listings/${pcListingId}`)
    revalidateTag(`pc-listing-${pcListingId}`, 'max')
  } catch (error) {
    console.error(`Failed to revalidate PC report path: ${pcListingId}`, error)
  }
}

export async function invalidateUser(userId: string) {
  try {
    revalidatePath(`/users/${userId}`)
    revalidateTag(`user-${userId}`, 'max')
  } catch (error) {
    console.error(`Failed to revalidate user path: ${userId}`, error)
  }
}

export async function invalidateSitemap() {
  try {
    revalidatePath('/sitemap.xml')
    revalidateTag('sitemap', 'max')
  } catch (error) {
    console.error('Failed to revalidate sitemap', error)
  }
}

/** Expires at once: a stale-while-revalidate read would show the old title, cover or sitemap entry once more. */
export async function withdrawGameFromPublicCaches(gameId: string) {
  try {
    revalidatePath(`/games/${gameId}`)
    revalidatePath('/sitemap.xml')
    revalidateTag(`game-${gameId}`, { expire: 0 })
    revalidateTag('sitemap', { expire: 0 })
  } catch (error) {
    console.error(`Failed to withdraw game from public caches: ${gameId}`, error)
  }
}

/** For new, renamed or deleted emulators, devices, brands and chips: their names are page addresses. */
export function refreshHardwareCatalog() {
  clearHardwareResultCaches()
  try {
    revalidatePath('/sitemap.xml')
    for (const tag of ['emulators', 'devices', 'sitemap']) revalidateTag(tag, { expire: 0 })
  } catch (error) {
    console.error('Failed to refresh the hardware pages', error)
  }
}

export async function invalidateListPages() {
  try {
    revalidatePath('/games')
    revalidatePath('/listings')
    revalidatePath('/pc-listings')
  } catch (error) {
    console.error('Failed to revalidate list pages', error)
  }
}

export async function invalidateGameRelatedContent(gameId: string) {
  const startTime = performance.now()

  await invalidateGame(gameId)
  await invalidateListPages()

  const duration = performance.now() - startTime
  console.log(`[SEO] Batch invalidation for game ${gameId} completed in ${duration.toFixed(2)}ms`)
}

export async function revalidateByTag(tag: string) {
  try {
    revalidateTag(tag, 'max')
  } catch (error) {
    console.error(`Failed to revalidate tag: ${tag}`, error)
  }
}

export async function invalidateReportsSeo(reports: readonly ReportSeoTarget[]) {
  if (reports.length === 0) return

  const tags = new Set<string>()
  const pages = new Map<string, () => Promise<void>>()
  for (const report of reports) {
    tags.add(`game-${report.gameId}`)
    tags.add(`emulator-${report.emulatorId}`)
    if (report.reportType === 'handheld') {
      tags.add('listings')
      tags.add(`device-${report.deviceId}`)
      pages.set(`listing-${report.id}`, () => invalidateListing(report.id))
    } else {
      tags.add('pc-listings')
      tags.add(`cpu-${report.cpuId}`)
      if (report.gpuId) tags.add(`gpu-${report.gpuId}`)
      pages.set(`pc-listing-${report.id}`, () => invalidatePcListing(report.id))
    }
  }

  await Promise.all([...pages.values()].map((invalidatePage) => invalidatePage()))
  await invalidateListPages()
  await invalidateSitemap()
  await Promise.all([...tags].map((tag) => revalidateByTag(tag)))
}
