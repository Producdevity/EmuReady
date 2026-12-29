import { api } from '@/lib/api'

export function useRefreshReportLists() {
  const utils = api.useUtils()

  return () =>
    Promise.all([
      ...[utils.listings, utils.pcListings].flatMap((reports) => [
        reports.get.invalidate(),
        reports.getAll.invalidate(),
        reports.getPending.invalidate(),
        reports.getProcessed.invalidate(),
        reports.stats.invalidate(),
        reports.autoRejectRiskyPreview.invalidate(),
      ]),
      utils.listings.statistics.invalidate(),
      utils.reportBrowse.invalidate(),
      utils.hardwareResults.invalidate(),
      utils.reportRatings.invalidate(),
      utils.gameReports.invalidate(),
      utils.reportHistory.invalidate(),
      utils.bookmarks.invalidate(),
      utils.followedGames.invalidate(),
      utils.social.getActivityFeed.invalidate(),
      utils.users.getUserById.invalidate(),
      utils.games.get.invalidate(),
      utils.games.byId.invalidate(),
      utils.games.stats.invalidate(),
      utils.games.getPendingGames.invalidate(),
      utils.devices.get.invalidate(),
      utils.devices.byId.invalidate(),
      utils.devices.trendingSummary.invalidate(),
      utils.emulators.get.invalidate(),
      utils.emulators.byId.invalidate(),
      utils.emulators.trending.invalidate(),
    ])
}
