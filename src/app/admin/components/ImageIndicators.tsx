interface GameWithImages {
  boxartUrl?: string | null
  bannerUrl?: string | null
  imageUrl?: string | null
}

interface Props {
  game: GameWithImages
  size?: 'sm' | 'md'
}

function ImageIndicators(props: Props) {
  const dotSize = props.size === 'md' ? 'w-2 h-2' : 'w-1.5 h-1.5'

  return (
    <div className="flex gap-0.5">
      {props.game.boxartUrl && (
        <div className={`${dotSize} bg-blue-500 rounded-full`} title="Box Art available" />
      )}
      {props.game.bannerUrl && (
        <div className={`${dotSize} bg-green-500 rounded-full`} title="Banner available" />
      )}
      {props.game.imageUrl && (
        <div className={`${dotSize} bg-purple-500 rounded-full`} title="Main Image available" />
      )}
    </div>
  )
}

export default ImageIndicators
