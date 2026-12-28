import storageKeys from '@/data/storageKeys'
import { ms } from '@/utils/time'

const HIDDEN_FOR = ms.days(30)

/** Runs before the first paint, so that the page below the bar never moves. */
export const SHOW_BAR_SCRIPT = `try{
  var closedAt=Number(localStorage.getItem(${JSON.stringify(storageKeys.popups.openInAppClosedAt)}));
  if(/Android/.test(navigator.userAgent)&&!matchMedia('(display-mode: standalone)').matches&&Date.now()-closedAt>${HIDDEN_FOR})
    document.documentElement.dataset.appBar='';
}catch{}`

export function closeBar() {
  delete document.documentElement.dataset.appBar
  try {
    localStorage.setItem(storageKeys.popups.openInAppClosedAt, String(Date.now()))
  } catch {
    // Without storage the bar comes back on the next visit.
  }
}
