const PREFIX = process.env.NEXT_PUBLIC_LOCAL_STORAGE_PREFIX ?? '@EmuReady_'

const storageKeys = {
  theme: `${PREFIX}theme`,
  buttonStyle: `${PREFIX}button_style`,
  hideDefaultCustomFields: `${PREFIX}hide_default_custom_fields`,
  reviewShortcuts: `${PREFIX}review_shortcuts`,
  newListing: {
    draft: `${PREFIX}new_report_draft`,
    linkConfig: `${PREFIX}new_report_link_config`,
    lastUsedEmulatorSettings: `${PREFIX}last_used_emulator_settings`,
  },
  popups: {
    voteReminderDismissed: `${PREFIX}vote_reminder_dismissed`,
    supportBannerDismissed: `${PREFIX}support_banner_dismissed`,
    openInAppClosedAt: `${PREFIX}open_in_app_closed_at`,
  },
  analytics: {
    trackedSessionId: `${PREFIX}analytics_tracked_session_id`,
  },
  cookies: {
    preferences: `${PREFIX}cookie_preferences`,
    consent: `${PREFIX}cookie_consent`,
    consentDate: `${PREFIX}cookie_consent_date`,
  },
  pagination: {
    listingsPageSize: `${PREFIX}listings_page_size`,
    pcListingsPageSize: `${PREFIX}pc_listings_page_size`,
  },
  reportFilters: {
    usesMyDevice: `${PREFIX}report_filters_uses_my_device`,
    myDevices: `${PREFIX}report_filters_my_devices`,
    myDevicesAccount: `${PREFIX}report_filters_my_devices_account`,
    chosenDevice: `${PREFIX}chosen_device`,
    otherType: `${PREFIX}report_filters_other_type`,
    isColumnHidden: `${PREFIX}report_filters_column_hidden`,
  },
  reportColumns: {
    handheld: `${PREFIX}handheld_report_columns`,
    pc: `${PREFIX}pc_report_columns`,
  },
  columnVisibility: {
    adminEmulators: `${PREFIX}admin_emulators_column_visibility`,
    adminGames: `${PREFIX}admin_games_column_visibility`,
    adminListings: `${PREFIX}admin_listings_column_visibility`,
    adminProcessedListings: `${PREFIX}admin_processed_reports_column_visibility`,
    adminPcProcessedListings: `${PREFIX}admin_pc_processed_listings_column_visibility`,
    adminUsers: `${PREFIX}admin_users_column_visibility`,
    adminVerifiedDevelopers: `${PREFIX}admin_verified_developers_column_visibility`,
    adminUserBans: `${PREFIX}admin_user_bans_column_visibility`,
    adminPcListings: `${PREFIX}admin_pc_listings_column_visibility`,
    adminApiKeys: `${PREFIX}admin_api_keys_column_visibility`,
    adminEntitlements: `${PREFIX}admin_entitlements_column_visibility`,
  },
} as const

export default storageKeys
