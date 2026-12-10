import { gtag } from './gtag'
import { getPageContext } from './pageContext'

export function trackPageView(): void {
  if (typeof window === 'undefined') return
  const context = getPageContext()
  gtag('set', context)
  gtag('event', 'page_view', context)
}
