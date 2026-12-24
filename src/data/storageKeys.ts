const PREFIX = process.env.NEXT_PUBLIC_LOCAL_STORAGE_PREFIX ?? '@EmuReady_'

const storageKeys = {
  theme: `${PREFIX}theme`,
  hideDefaultCustomFields: `${PREFIX}hide_default_custom_fields`,
  showSystemIcons: `${PREFIX}show_system_icons`,
  showEmulatorLogos: `${PREFIX}show_emulator_logos`,
  newListing: {
    lastUsedDevice: `${PREFIX}new_listing_last_used_device`,
    lastUsedEmulatorSettings: `${PREFIX}last_used_emulator_settings`,
  },
  popups: {
    voteReminderDismissed: `${PREFIX}vote_reminder_dismissed`,
    supportBannerDismissed: `${PREFIX}support_banner_dismissed`,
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
    otherType: `${PREFIX}report_filters_other_type`,
  },
  reportColumns: {
    handheld: `${PREFIX}handheld_report_columns`,
    pc: `${PREFIX}pc_report_columns`,
  },
  columnVisibility: {
    listings: `${PREFIX}listings_column_visibility`,
    games: `${PREFIX}games_column_visibility`,
    adminApprovals: `${PREFIX}admin_approvals_column_visibility`,
    adminPcListingApprovals: `${PREFIX}admin_pc_listing_approvals_column_visibility`,
    adminGameApprovals: `${PREFIX}admin_game_approvals_column_visibility`,
    adminBrands: `${PREFIX}admin_brands_column_visibility`,
    adminDevices: `${PREFIX}admin_devices_column_visibility`,
    adminEmulators: `${PREFIX}admin_emulators_column_visibility`,
    adminGames: `${PREFIX}admin_games_column_visibility`,
    adminListings: `${PREFIX}admin_listings_column_visibility`,
    adminPerformance: `${PREFIX}admin_performance_column_visibility`,
    adminProcessedListings: `${PREFIX}admin_processed_reports_column_visibility`,
    adminPcProcessedListings: `${PREFIX}admin_pc_processed_listings_column_visibility`,
    adminSoCs: `${PREFIX}admin_socs_column_visibility`,
    adminSystems: `${PREFIX}admin_systems_column_visibility`,
    adminTrustLogs: `${PREFIX}admin_trust_logs_column_visibility`,
    adminUsers: `${PREFIX}admin_users_column_visibility`,
    adminVerifiedDevelopers: `${PREFIX}admin_verified_developers_column_visibility`,
    adminPermissions: `${PREFIX}admin_permissions_column_visibility`,
    adminPermissionLogs: `${PREFIX}admin_permission_logs_column_visibility`,
    adminAuditLogs: `${PREFIX}admin_audit_logs_column_visibility`,
    adminReports: `${PREFIX}admin_reports_column_visibility`,
    adminUserBans: `${PREFIX}admin_user_bans_column_visibility`,
    adminCpus: `${PREFIX}admin_cpus_column_visibility`,
    adminGpus: `${PREFIX}admin_gpus_column_visibility`,
    adminPcListings: `${PREFIX}admin_pc_listings_column_visibility`,
    pcListings: `${PREFIX}pc_listings_column_visibility`,
    adminBadges: `${PREFIX}admin_badges_column_visibility`,
    adminApiKeys: `${PREFIX}admin_api_keys_column_visibility`,
    developerApiKeys: `${PREFIX}developer_api_keys_column_visibility`,
    adminEntitlements: `${PREFIX}admin_entitlements_column_visibility`,
    adminVoteInvestigation: `${PREFIX}admin_vote_investigation_column_visibility`,
  },
} as const

export default storageKeys
