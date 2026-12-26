'use client'

import { Search } from 'lucide-react'
import { type ComponentProps, type Ref, useId, useState } from 'react'
import {
  Button,
  Cover,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
} from '@/components/ui'
import { cn } from '@/lib/utils'
import { getImageAddressError } from './game-image'
import { GameImageSearch } from './GameImageSearch'

interface Props extends Pick<
  ComponentProps<typeof GameImageSearch>,
  'gameTitle' | 'system' | 'canSearchIgdb'
> {
  /** Which image this is, for example "Cover". */
  name: string
  addressRef?: Ref<HTMLInputElement>
  hint?: string
  isWide?: boolean
  value: string
  onChange: (address: string) => void
  onUseForAll?: () => void
  canUseAnyAddress: boolean
}

export function GameImageField(props: Props) {
  const id = useId()
  const [isSearching, setIsSearching] = useState(false)
  const error = getImageAddressError(props.value, props.canUseAnyAddress)

  return (
    <div className="flex items-start gap-4 large-text:flex-col">
      <Cover
        title={props.gameTitle}
        src={error ? null : props.value.trim()}
        className={cn('w-25', props.isWide && 'aspect-video w-34')}
      />
      <div className="min-w-0 flex-1 space-y-2.5 large-text:w-full">
        <label htmlFor={id} className="block font-medium">
          {`${props.name} address`}
        </label>
        <Input
          ref={props.addressRef}
          id={id}
          inputMode="url"
          placeholder="https://"
          value={props.value}
          onChange={(event) => props.onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error || props.hint ? `${id}-hint` : undefined}
        />
        {(error ?? props.hint) && (
          <p id={`${id}-hint`} className={cn('text-sm', error ? 'text-danger' : 'text-soft')}>
            {error ?? props.hint}
          </p>
        )}
        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" size="sm" icon={Search} onClick={() => setIsSearching(true)}>
            Search images
          </Button>
          {props.value && props.onUseForAll && (
            <Button variant="secondary" size="sm" onClick={props.onUseForAll}>
              Use for all three
            </Button>
          )}
          {props.value && (
            <Button
              variant="secondary"
              size="sm"
              className="text-danger"
              onClick={() => props.onChange('')}
            >
              Remove
            </Button>
          )}
        </div>
      </div>

      <Dialog open={isSearching} onOpenChange={setIsSearching}>
        <DialogContent className="max-w-3xl" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{`Search images: ${props.name}`}</DialogTitle>
          </DialogHeader>
          <GameImageSearch
            gameTitle={props.gameTitle}
            system={props.system}
            canSearchIgdb={props.canSearchIgdb}
            selectedUrl={props.value}
            onPick={(url) => {
              props.onChange(url)
              setIsSearching(false)
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
