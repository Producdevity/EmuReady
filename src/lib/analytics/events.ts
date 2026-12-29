import * as z from 'zod'
import { ReportReason } from '@orm'

const reportType = z.enum(['handheld', 'pc'])

const RETRO_CATALOG_LINK_LOCATIONS = [
  'device_view_modal',
  'listing_details',
  'devices_table',
  'listing_card',
  'trending_devices',
] as const

export const analyticsEvents = {
  search: z.object({
    search_term: z.string().min(1),
    search_location: z.enum([
      'navbar',
      'home',
      'not_found',
      'games',
      'handheld_reports',
      'pc_reports',
    ]),
  }),
  filter_change: z.object({
    report_type: reportType,
    filter_name: z.enum([
      'system',
      'device',
      'soc',
      'cpu',
      'gpu',
      'os',
      'emulator',
      'performance',
      'my_reports',
      'my_device',
      'same_chip',
      'memory',
      'emulator_settings',
      'all',
    ]),
    filter_action: z.enum(['set', 'clear', 'clear_all']),
    selected_count: z.number().int().nonnegative().optional(),
    filter_value: z.string().optional(),
  }),
  select_content: z.object({
    content_type: z.enum(['device', 'emulator']),
    item_id: z.string(),
    content_source: z.enum(['home_trending_devices', 'home_popular_emulators']),
    report_type: reportType.optional(),
  }),
  report_view: z.object({
    report_type: reportType,
    emulator_name: z.string().optional(),
    system_name: z.string().optional(),
    device_name: z.string().optional(),
    performance_label: z.string().optional(),
  }),
  report_vote: z.object({
    report_type: reportType,
    vote_direction: z.enum(['up', 'down', 'remove']),
  }),
  comment_create: z.object({
    report_type: reportType,
    is_reply: z.boolean(),
  }),
  report_flag: z.object({
    report_type: reportType,
    flag_reason: z.enum(ReportReason),
  }),
  report_form_start: z.object({ report_type: reportType }),
  report_form_submit: z.object({ report_type: reportType }),
  report_form_error: z.object({
    report_type: reportType,
    error_type: z.enum(['validation', 'server', 'signed_out']),
  }),
  report_create: z.object({ report_type: reportType }),
  login: z.object({ method: z.enum(['google', 'discord', 'github', 'email', 'other']) }),
  sign_up: z.object({ method: z.enum(['google', 'discord', 'github', 'email', 'other']) }),
  vote_reminder_view: z.object({}),
  vote_reminder_click: z.object({}),
  vote_reminder_dismiss: z.object({}),
  support_banner_view: z.object({ variant: z.enum(['home', 'list', 'detail']) }),
  support_banner_click: z.object({ variant: z.enum(['home', 'list', 'detail']) }),
  support_banner_dismiss: z.object({ variant: z.enum(['home', 'list', 'detail']) }),
  app_download_click: z.object({
    platform: z.enum(['android', 'ios']),
    app_name: z.enum(['emuready', 'emuready_lite', 'emuready_beta']),
    link_location: z.enum(['home', 'footer', 'downloads']),
  }),
  partner_link_click: z.object({
    partner: z.enum(['retrocatalog']),
    link_location: z.enum(RETRO_CATALOG_LINK_LOCATIONS),
  }),
  navigation_click: z.object({
    menu_item: z.string().min(1),
    nav_location: z.enum([
      'main_nav',
      'home_actions',
      'home_trending_devices',
      'home_popular_emulators',
      'profile_tabs',
    ]),
  }),
  page_not_found: z.object({}),
  preference_update: z.object({
    preference_type: z.enum(['general', 'device', 'soc', 'privacy']),
  }),
} satisfies Record<string, z.ZodObject>

export type AnalyticsEventName = keyof typeof analyticsEvents

export type AnalyticsEventParams<Name extends AnalyticsEventName> = z.input<
  (typeof analyticsEvents)[Name]
>

export type ReportType = z.infer<typeof reportType>

export type SignInMethod = AnalyticsEventParams<'login'>['method']

export type RetroCatalogLinkLocation = (typeof RETRO_CATALOG_LINK_LOCATIONS)[number]
