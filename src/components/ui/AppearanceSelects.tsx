import { ButtonStyleSelect } from './ButtonStyleSelect'
import { ColorSelect } from './ColorSelect'

export function AppearanceSelects() {
  return (
    <div className="flex flex-wrap gap-3 *:min-w-38 *:flex-1 *:not-large-text:max-w-44">
      <ColorSelect />
      <ButtonStyleSelect />
    </div>
  )
}
