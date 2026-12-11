import { CheckCircle, XCircle, Calendar, User, Database, ImageIcon, Copy, Eye } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { isNumber } from 'remeda'
import { type ProcessingAction } from '@/app/admin/games/approvals/page'
import { getGameImages } from '@/app/admin/games/components/game-images'
import { GameImageViewer } from '@/app/admin/games/components/GameImageViewer'
import { ImagePreviewModal } from '@/app/admin/games/components/ImagePreviewModal'
import {
  ApprovalStatusBadge,
  Button,
  Code,
  ImageRenderer,
  LocalizedDate,
  Modal,
} from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { getTgdbGameId } from '@/schemas/gameMetadata'
import { type GameImageType } from '@/types/models'
import { type RouterOutput } from '@/types/trpc'
import { type Maybe, type Nullable } from '@/types/utils'
import { copyToClipboard } from '@/utils/copyToClipboard'
import getImageUrl from '@/utils/getImageUrl'
import { hasRolePermission } from '@/utils/permissions'
import { Role } from '@orm'

type Game = RouterOutput['games']['getPendingGames']['games'][number]

interface Props {
  isOpen: boolean
  onClose: () => void
  selectedGame: Nullable<Game>
  onShowConfirmation: (gameId: string, action: ProcessingAction) => void
  isProcessing: boolean
  processingAction: Nullable<ProcessingAction>
}

export default function GameDetailsModal(props: Props) {
  const router = useRouter()
  const [isImagePreviewOpen, setIsImagePreviewOpen] = useState(false)
  const [previewImageType, setPreviewImageType] = useState<GameImageType>('boxart')

  // Get current user to check permissions
  const currentUserQuery = api.users.me.useQuery()
  const isSuperAdmin = currentUserQuery.data?.role
    ? hasRolePermission(currentUserQuery.data.role, Role.SUPER_ADMIN)
    : false

  if (!props.selectedGame) return null

  // Get tgdbGameId with backward compatibility (tgdbGameId field first, then metadata.tgdbId)
  const tgdbGameId = getTgdbGameId(props.selectedGame)
  const images = getGameImages(props.selectedGame)

  const handleCopyToClipboard = (text: Maybe<string | number>, label: string) => {
    if (!text) return
    const value = isNumber(text) ? text.toString() : text
    copyToClipboard(value, label)
  }

  const navigateToUserModal = (userId: string) => {
    props.onClose()
    router.push(`/admin/users?userId=${userId}`) // Navigate to admin users page with user modal open
  }

  const handleImageClick = (imageType: GameImageType) => {
    setPreviewImageType(imageType)
    setIsImagePreviewOpen(true)
  }

  return (
    <Modal isOpen={props.isOpen} onClose={props.onClose} title="Game Details" size="4xl">
      <div className="relative">
        {/* Header with Hero Image */}
        <div className="relative h-48 bg-gradient-to-br from-blue-500 via-purple-600 to-pink-500 rounded-t-lg overflow-hidden">
          {images[0] && (
            <div className="absolute inset-0 bg-black/20">
              <ImageRenderer
                src={getImageUrl(images[0].url, props.selectedGame.title)}
                alt={props.selectedGame.title}
                fill
                className="object-cover opacity-30"
                unoptimized
              />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

          {/* Game Title Overlay */}
          <div className="absolute bottom-4 left-6 right-6">
            <div className="flex items-center gap-3 mb-2">
              <ApprovalStatusBadge status={props.selectedGame.status} />
              {tgdbGameId && (
                <div className="flex items-center gap-1 px-2 py-1 bg-black/30 rounded-full text-xs text-white">
                  <Database className="w-3 h-3" />
                  TGDB ID: <Code label={tgdbGameId} maxLength={20} />
                </div>
              )}
            </div>
            <h1 className="text-2xl font-bold text-white mb-1 drop-shadow-lg">
              {props.selectedGame.title}
            </h1>
            <p className="text-blue-100 font-medium drop-shadow">
              {props.selectedGame.system?.name || 'Unknown System'}
            </p>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Image Gallery */}
          {images.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <ImageIcon className="w-5 h-5" />
                {images.length === 1 ? 'Game Image' : 'Game Images'}
              </h3>
              <GameImageViewer
                game={props.selectedGame}
                layoutId="game-details-images"
                heightClassName="h-64"
                onImageClick={handleImageClick}
              />
            </div>
          )}

          {/* Details Grid */}
          <div className="grid md:grid-cols-2 gap-6">
            {/* Submission Info */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <User className="w-5 h-5" />
                Submission Details
              </h3>

              <div className="space-y-3">
                {/* Submitter */}
                <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg transition-colors duration-200 hover:bg-gray-100 dark:hover:bg-gray-700">
                  {props.selectedGame.submitter?.profileImage && (
                    <Image
                      src={props.selectedGame.submitter.profileImage}
                      alt={props.selectedGame.submitter.name ?? 'Submitter'}
                      width={32}
                      height={32}
                      className="w-8 h-8 rounded-full object-cover"
                      style={{ width: 'auto', height: 'auto' }}
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    {props.selectedGame.submitter?.id && isSuperAdmin ? (
                      <button
                        onClick={() => {
                          if (!props.selectedGame?.submitter?.id) return
                          navigateToUserModal(props.selectedGame.submitter.id)
                        }}
                        className="text-left w-full text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors duration-200"
                        title="View user details"
                      >
                        {props.selectedGame.submitter.name ?? 'Unknown User'}
                      </button>
                    ) : props.selectedGame.submitter?.id && !isSuperAdmin ? (
                      <Link
                        href={`/users/${props.selectedGame.submitter.id}`}
                        className="text-left w-full text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors duration-200"
                        title="View public profile"
                      >
                        {props.selectedGame.submitter.name ?? 'Unknown User'}
                      </Link>
                    ) : (
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {props.selectedGame.submitter?.name ?? 'Unknown User'}
                      </p>
                    )}
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      {props.selectedGame.submitter?.email}
                    </p>
                  </div>
                  {props.selectedGame.submitter?.id && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!props.selectedGame?.submitter?.id) return
                        handleCopyToClipboard(props.selectedGame.submitter.id, 'Submitter ID')
                      }}
                      className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors duration-200"
                      title="Copy User ID"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Submission Date */}
                {props.selectedGame?.submittedAt && (
                  <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                    <div className="flex items-center gap-2 mb-1">
                      <Calendar className="w-4 h-4 text-gray-500" />
                      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        Submitted
                      </span>
                    </div>
                    <p className="text-sm text-gray-900 dark:text-white">
                      <LocalizedDate date={props.selectedGame.submittedAt} format="date" />
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      <LocalizedDate date={props.selectedGame.submittedAt} format="timeAgo" />
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* System & Technical Info */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Database className="w-5 h-5" />
                Technical Details
              </h3>

              <div className="space-y-3">
                {/* System Info */}
                <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Platform
                  </p>
                  <p className="text-sm text-gray-900 dark:text-white">
                    {props.selectedGame.system?.name || 'Unknown System'}
                  </p>
                  {props.selectedGame.system?.key && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-4">
                      <span className="font-bold">Key: </span>
                      {props.selectedGame.system.key}
                    </p>
                  )}
                  {props.selectedGame.system?.tgdbPlatformId && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                      <span className="font-bold">TGDB Platform ID: </span>
                      {props.selectedGame.system.tgdbPlatformId}
                    </p>
                  )}
                </div>

                {props.selectedGame.isErotic && (
                  <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                    <p className="text-xs text-red-600 dark:text-red-400 font-medium">
                      Contains erotic content
                    </p>
                  </div>
                )}

                {/* Game IDs */}
                <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Identifiers
                  </p>
                  <div className="space-y-1">
                    <div className="flex items-center">
                      <span className="text-xs text-gray-500 dark:text-gray-400">Game ID:</span>
                      <div className="flex items-center gap-1 ml-4">
                        <Code
                          label={props.selectedGame.id}
                          maxLength={20}
                          value={props.selectedGame.id}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!props.selectedGame?.id) return toast.warning('No game selected')
                            handleCopyToClipboard(props.selectedGame.id, 'Game ID')
                          }}
                          className="p-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                          title="Copy Game ID"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    {tgdbGameId && (
                      <div className="flex items-center">
                        <span className="text-xs text-gray-500 dark:text-gray-400">TGDB ID:</span>
                        <div className="flex items-center gap-1 ml-4">
                          <Code
                            value={tgdbGameId}
                            label={tgdbGameId ?? 'N/A'}
                            hideTooltip={!tgdbGameId}
                            maxLength={20}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyToClipboard(tgdbGameId.toString(), 'TheGamesDB ID')
                            }
                            className="p-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                            title="Copy Game ID"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions Bar */}
          <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <Link
              href={`/games/${props.selectedGame.id}`}
              className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors duration-200"
            >
              <Eye className="w-4 h-4" />
              View Public Page
            </Link>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <Button
              variant="ghost"
              onClick={props.onClose}
              className="mr-auto"
              disabled={props.isProcessing}
            >
              Close
            </Button>
            <Button
              variant="danger"
              icon={XCircle}
              onClick={() => {
                if (!props.selectedGame?.id) return toast.warning('No game selected')
                props.onShowConfirmation(props.selectedGame.id, 'reject')
              }}
              disabled={props.isProcessing}
              isLoading={props.processingAction === 'reject'}
              className="min-w-[100px] transition-all duration-200 hover:scale-105"
            >
              Reject
            </Button>
            <Button
              variant="primary"
              icon={CheckCircle}
              onClick={() => {
                if (!props.selectedGame?.id) return toast.warning('No game selected')
                props.onShowConfirmation(props.selectedGame.id, 'approve')
              }}
              disabled={props.isProcessing}
              isLoading={props.processingAction === 'approve'}
              className="min-w-[100px] transition-all duration-200 hover:scale-105"
            >
              Approve
            </Button>
          </div>
        </div>
      </div>

      {/* Image Preview Modal */}
      <ImagePreviewModal
        isOpen={isImagePreviewOpen}
        onClose={() => setIsImagePreviewOpen(false)}
        game={props.selectedGame}
        initialImageType={previewImageType}
      />
    </Modal>
  )
}
