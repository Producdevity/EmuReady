'use client'

import Image, { type ImageProps } from 'next/image'
import { type SyntheticEvent, useState } from 'react'
import { getImageRenderMode, getSizedImageUrl } from '@/utils/imageUrls'

const PLACEHOLDER_SRC = '/placeholder/game.svg'

type Props = Omit<ImageProps, 'priority'> & {
  /** Called when an image is showing, or when the placeholder failed too. */
  onSettled?: () => void
}

/** Shows a smaller version of large covers, then the original, then the placeholder. */
export function ImageRenderer(props: Props) {
  const { onSettled, ...imageProps } = props
  const [failure, setFailure] = useState({ src: props.src, count: 0 })
  if (failure.src !== props.src) setFailure({ src: props.src, count: 0 })

  function handleLoad(event: SyntheticEvent<HTMLImageElement>) {
    props.onLoad?.(event)
    onSettled?.()
  }

  if (typeof props.src !== 'string') {
    return <Image {...imageProps} src={props.src} alt={props.alt} onLoad={handleLoad} />
  }

  const sources = [...new Set([getSizedImageUrl(props.src), props.src, PLACEHOLDER_SRC])]
  const src = sources[failure.count] ?? PLACEHOLDER_SRC

  function handleError(event: SyntheticEvent<HTMLImageElement>) {
    if (src === props.src) props.onError?.(event)
    if (failure.count >= sources.length - 1) onSettled?.()
    setFailure({ src: props.src, count: failure.count + 1 })
  }

  const isExternal = getImageRenderMode(src) === 'external-img'

  return (
    <Image
      {...imageProps}
      src={src}
      alt={props.alt}
      unoptimized={isExternal || props.unoptimized}
      referrerPolicy={isExternal ? 'no-referrer' : props.referrerPolicy}
      onLoad={handleLoad}
      onError={handleError}
    />
  )
}
