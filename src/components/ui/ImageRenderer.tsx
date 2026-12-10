'use client'

import Image, { type ImageProps } from 'next/image'
import { type CSSProperties, type ImgHTMLAttributes, type SyntheticEvent, useState } from 'react'
import { getImageRenderMode, getSizedImageUrl } from '@/utils/imageUrls'

const PLACEHOLDER_SRC = '/placeholder/game.svg'

type NativeImageDimension = ImgHTMLAttributes<HTMLImageElement>['width']

type Props = Omit<ImageProps, 'priority'> & {
  /** Called when an image is showing, or when the placeholder failed too. */
  onSettled?: () => void
}

function createFillImageStyle(fill: ImageProps['fill'], style: ImageProps['style']): CSSProperties {
  if (!fill) return style ?? {}

  return {
    position: 'absolute',
    height: '100%',
    width: '100%',
    inset: 0,
    color: 'transparent',
    ...style,
  }
}

function getNativeDimension(value: ImageProps['width']): NativeImageDimension {
  if (typeof value === 'number' || typeof value === 'string') return value
  return undefined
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

  if (getImageRenderMode(src) !== 'external-img') {
    return (
      <Image {...imageProps} src={src} alt={props.alt} onLoad={handleLoad} onError={handleError} />
    )
  }

  return (
    <img
      src={src}
      alt={props.alt}
      width={props.fill ? undefined : getNativeDimension(props.width)}
      height={props.fill ? undefined : getNativeDimension(props.height)}
      className={props.className}
      style={createFillImageStyle(props.fill, props.style)}
      loading={props.preload ? 'eager' : props.loading}
      fetchPriority={props.fetchPriority ?? (props.preload ? 'high' : undefined)}
      decoding={props.decoding ?? 'async'}
      referrerPolicy="no-referrer"
      onLoad={handleLoad}
      onError={handleError}
    />
  )
}
