'use client'

import { Search, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, type SubmitEvent } from 'react'
import { Dialog, DialogClose, DialogSurface, DialogTitle, Input } from '@/components/ui'
import { trackSearch } from '@/lib/analytics'

interface Props {
  isOpen: boolean
  onClose: () => void
}

function MobileSearchOverlay(props: Props) {
  return (
    <Dialog open={props.isOpen} onOpenChange={(isOpen) => !isOpen && props.onClose()}>
      <DialogSurface
        aria-describedby={undefined}
        overlayClassName="backdrop-blur-xl"
        areaClassName="items-start"
        className="w-full max-w-2xl"
      >
        <DialogTitle className="sr-only">Search games</DialogTitle>
        <SearchForm onClose={props.onClose} />
      </DialogSurface>
    </Dialog>
  )
}

interface SearchFormProps {
  onClose: () => void
}

function SearchForm(props: SearchFormProps) {
  const router = useRouter()
  const [query, setQuery] = useState('')

  function handleSearch(event: SubmitEvent) {
    event.preventDefault()
    const term = query.trim()
    if (!term) return
    trackSearch(term, 'navbar')
    router.push(`/games?search=${encodeURIComponent(term)}`)
    props.onClose()
  }

  return (
    <form onSubmit={handleSearch} className="flex items-center gap-2">
      <Input
        type="search"
        aria-label="Search games"
        placeholder="Search games..."
        enterKeyHint="search"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        leftIcon={<Search className="size-5" aria-hidden="true" />}
        className="min-w-0 flex-1"
        inputClassName="min-h-13 sm:text-lg"
      />
      <DialogClose
        aria-label="Close search"
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
      >
        <X className="size-5" aria-hidden="true" />
      </DialogClose>
    </form>
  )
}

export default MobileSearchOverlay
