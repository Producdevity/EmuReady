import { EmulatorLogo } from '@/components/icons'
import { Cover } from '@/components/ui/Cover'
import { type OptionPicture } from './types'

interface Props {
  name: string
  picture: OptionPicture
}

/** Reaches into the padding of its row, so a picture does not make the row higher. */
export function PickerPicture(props: Props) {
  const { kind, src } = props.picture

  return kind === 'logo' ? (
    <EmulatorLogo name={props.name} logo={src} size="sm" className="-my-1" />
  ) : (
    <Cover title={props.name} src={src} size="sm" className="mx-0.5 -my-1.5 w-7" />
  )
}
