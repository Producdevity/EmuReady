'use client'

import { motion, AnimatePresence } from 'framer-motion'
import { Search, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import {
  useState,
  useRef,
  useEffect,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { Input } from '@/components/ui'
import useMounted from '@/hooks/useMounted'
import { cn } from '@/lib/utils'

const FOCUS_DELAY_MS = 300
const BACKDROP_BLUR_PX = 20

interface MobileSearchOverlayProps {
  isOpen: boolean
  onClose: () => void
}

function MobileSearchOverlay(props: MobileSearchOverlayProps) {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState('')
  const mounted = useMounted()
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let focusTimeoutId: NodeJS.Timeout | undefined

    if (props.isOpen) {
      document.body.style.overflow = 'hidden'
      focusTimeoutId = setTimeout(() => {
        inputRef.current?.focus()
      }, FOCUS_DELAY_MS)
    } else {
      document.body.style.overflow = ''
    }

    return () => {
      document.body.style.overflow = ''
      if (focusTimeoutId) {
        clearTimeout(focusTimeoutId)
      }
    }
  }, [props.isOpen])

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const trimmedQuery = searchQuery.trim()
    if (trimmedQuery) {
      router.push(`/games?search=${encodeURIComponent(trimmedQuery)}`)
      setSearchQuery('')
      props.onClose()
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      setSearchQuery('')
      props.onClose()
    }
  }

  function handleBackdropClick(e: MouseEvent) {
    if (e.target === e.currentTarget) {
      props.onClose()
    }
  }

  if (!mounted) return null

  return createPortal(
    <AnimatePresence>
      {props.isOpen && (
        <>
          <motion.div
            className="fixed inset-0 bg-black/60 backdrop-blur-xl z-50"
            style={{ WebkitBackdropFilter: `blur(${BACKDROP_BLUR_PX}px)` }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={handleBackdropClick}
          />

          <motion.div
            className="fixed top-0 left-0 right-0 z-50 pt-4 sm:pt-20 px-4"
            initial={{ y: -100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -100, opacity: 0 }}
            transition={{
              type: 'spring',
              damping: 25,
              stiffness: 300,
            }}
          >
            <div className="max-w-2xl mx-auto">
              <div className="flex items-center justify-between mb-3 sm:mb-0">
                <motion.button
                  type="button"
                  onClick={props.onClose}
                  className={cn(
                    'flex items-center justify-center',
                    'w-10 h-10 rounded-full',
                    'bg-white/10 backdrop-blur-md',
                    'text-white hover:bg-white/20',
                    'transition-colors duration-150',
                    'sm:hidden',
                  )}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.1, duration: 0.2 }}
                  whileTap={{ scale: 0.9 }}
                  aria-label="Close search"
                >
                  <X className="h-5 w-5" />
                </motion.button>
                <motion.p
                  className="text-sm text-white/70 sm:hidden"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.15, duration: 0.2 }}
                >
                  Tap outside to close
                </motion.p>
                <div className="w-10 sm:hidden" />
              </div>

              <motion.form
                onSubmit={handleSearch}
                className="relative"
                initial={{ scale: 0.95 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.1, duration: 0.2 }}
              >
                <Input
                  ref={inputRef}
                  type="search"
                  aria-label="Search games"
                  placeholder="Search games..."
                  enterKeyHint="search"
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  onKeyDown={handleKeyDown}
                  leftIcon={<Search className="size-5" aria-hidden="true" />}
                  className="rounded-2xl shadow-2xl"
                  inputClassName="min-h-13 sm:text-lg"
                />

                <motion.button
                  type="button"
                  onClick={props.onClose}
                  className={cn(
                    'hidden sm:flex absolute -top-12 right-0 items-center justify-center',
                    'w-10 h-10 rounded-full',
                    'bg-white/10 backdrop-blur-md',
                    'text-white hover:bg-white/20',
                    'transition-colors duration-150',
                  )}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.15, duration: 0.2 }}
                  whileTap={{ scale: 0.9 }}
                  aria-label="Close search"
                >
                  <X className="h-5 w-5" />
                </motion.button>
              </motion.form>

              <motion.p
                className="hidden sm:block mt-4 text-center text-sm text-white/70"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.2 }}
              >
                Press ESC to close
              </motion.p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export default MobileSearchOverlay
