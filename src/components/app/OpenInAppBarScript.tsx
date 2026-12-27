import { SHOW_BAR_SCRIPT } from './open-in-app-bar'

function OpenInAppBarScript() {
  return <script id="open-in-app-bar" dangerouslySetInnerHTML={{ __html: SHOW_BAR_SCRIPT }} />
}

export default OpenInAppBarScript
