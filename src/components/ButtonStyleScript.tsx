import { InlineScript } from '@/components/InlineScript'
import { DEFAULT_BUTTON_STYLE } from '@/data/button-styles'
import storageKeys from '@/data/storageKeys'

export const BUTTON_STYLE_CODE = `{
  const showSavedStyle=()=>{try{
    document.documentElement.dataset.buttonStyle=JSON.parse(localStorage.getItem(${JSON.stringify(storageKeys.buttonStyle)}))??${JSON.stringify(DEFAULT_BUTTON_STYLE)};
  }catch{}};
  showSavedStyle();
  addEventListener('storage',showSavedStyle);
}`

export function ButtonStyleScript() {
  return <InlineScript code={BUTTON_STYLE_CODE} />
}
