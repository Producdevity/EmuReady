import { Button, Modal } from '@/components/ui'
import { type GameImageType } from '@/types/models'
import { type GameWithImages } from './game-images'
import { GameImageViewer } from './GameImageViewer'

interface Props {
  isOpen: boolean
  onClose: () => void
  game: GameWithImages | null
  initialImageType?: GameImageType
}

export function ImagePreviewModal(props: Props) {
  if (!props.game) return null

  return (
    <Modal
      isOpen={props.isOpen}
      onClose={props.onClose}
      title={`${props.game.title} - Images`}
      size="6xl"
    >
      <GameImageViewer
        game={props.game}
        initialImageType={props.initialImageType}
        layoutId="game-image-preview"
        heightClassName="h-96"
      />
      <div className="mt-4 flex justify-end border-t border-gray-200 pt-4 dark:border-gray-700">
        <Button variant="ghost" onClick={props.onClose}>
          Close
        </Button>
      </div>
    </Modal>
  )
}
