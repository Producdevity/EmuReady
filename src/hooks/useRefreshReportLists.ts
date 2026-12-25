import { api } from '@/lib/api'

/** Marks every answer that lists or counts reports and games as old. The shown ones load again. */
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
      utils.reportBrowse.invalidate(),
      utils.reportRatings.invalidate(),
      utils.gameReports.invalidate(),
      utils.reportHistory.invalidate(),
      utils.bookmarks.invalidate(),
      utils.games.get.invalidate(),
      utils.games.byId.invalidate(),
      utils.games.stats.invalidate(),
      utils.games.getPendingGames.invalidate(),
      utils.devices.get.invalidate(),
      utils.devices.byId.invalidate(),
      utils.emulators.get.invalidate(),
      utils.emulators.byId.invalidate(),
    ])
}
