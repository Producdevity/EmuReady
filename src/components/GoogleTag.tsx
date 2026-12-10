// Google's queue stub. gtag.js only reads the Arguments object, which needs a plain script.
// It defines a local function and sends nothing; src/lib/analytics/gtag.ts loads gtag.js only
// after the visitor accepts analytics cookies.
const STUB =
  'window.dataLayer=window.dataLayer||[];window.gtag=function gtag(){window.dataLayer.push(arguments)};'

function GoogleTag() {
  return <script id="google-tag-stub" dangerouslySetInnerHTML={{ __html: STUB }} />
}

export default GoogleTag
