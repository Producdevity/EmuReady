import { describe, expect, it } from 'vitest'
import { getContentGroup } from './contentGroup'

describe('getContentGroup', () => {
  it.each([
    ['/', 'home'],
    ['/listings', 'handheld_report_list'],
    ['/listings/new', 'handheld_report_create'],
    ['/listings/abc-123', 'handheld_report_detail'],
    ['/pc-listings', 'pc_report_list'],
    ['/pc-listings/abc-123', 'pc_report_detail'],
    ['/games/abc-123', 'game_detail'],
    ['/users/abc-123', 'user_profile'],
    ['/admin/approvals', 'admin'],
    ['/sign-in/factor-one', 'auth'],
    ['/privacy', 'legal'],
    ['/something-else', 'other'],
  ])('maps %s to %s', (pathname, group) => {
    expect(getContentGroup(pathname)).toBe(group)
  })
})
