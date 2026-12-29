import { InlineScript } from '@/components/InlineScript'
import storageKeys from '@/data/storageKeys'

const CODE = `try{if(localStorage.getItem(${JSON.stringify(storageKeys.popups.supportBannerDismissed)})==='true')document.documentElement.dataset.supportDismissed=''}catch(error){}`

export function DismissedBannerCheck() {
  return <InlineScript code={CODE} />
}
