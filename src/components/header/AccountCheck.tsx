import { InlineScript } from '@/components/InlineScript'

const CODE = `if(document.cookie.split('; ').some(function(cookie){return/^__session(_[^=]*)?=/.test(cookie)||/^__client_uat(_[^=]*)?=(?!0$)/.test(cookie)}))document.documentElement.dataset.account=''`

/** Marks the document before it shows the header, if the cookies of Clerk name an account. */
export function AccountCheck() {
  return <InlineScript code={CODE} />
}
