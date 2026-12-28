/** The iOS app, as App Store Connect and Apple's developer account name it. */
export const IOS_APP = {
  storeId: '6751654612',
  id: 'GXDTUCF7N4.com.producdevity.emureadyapp',
} as const

const FREE_ANDROID_APP_URL =
  'https://play.google.com/store/apps/details?id=com.producdevity.emureadylite'
const ANDROID_APP_SCHEME = 'emuready'
const APP_SITE = 'www.emuready.com'

export const APP_SECTIONS = ['listings', 'pc-listings', 'games', 'users'] as const

const ID = '[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const APP_PATH = new RegExp(`^/(${APP_SECTIONS.join('|')})/${ID}$`, 'i')

/** Whether the app has a screen for this page. */
export function isAppPath(pathname: string): boolean {
  return APP_PATH.test(pathname)
}

/** Android opens the installed app, the paid one first, or else the free app on Google Play. */
export function androidAppLink(pathname: string): string {
  const parameters = [
    `scheme=${ANDROID_APP_SCHEME}`,
    `S.browser_fallback_url=${encodeURIComponent(FREE_ANDROID_APP_URL)}`,
  ]
  return `intent://${APP_SITE}${pathname}#Intent;${parameters.join(';')};end`
}
