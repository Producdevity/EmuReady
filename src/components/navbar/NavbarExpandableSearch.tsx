'use client'

import { motion } from 'framer-motion'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { GameSearchField } from '@/features/games/search/client/GameSearchField'

function NavbarExpandableSearch() {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!isExpanded) {
    return (
      <button
        type="button"
        onClick={() => setIsExpanded(true)}
        aria-label="Search games"
        className="flex items-center justify-center rounded-xl px-4 py-2.5 text-gray-700 transition hover:scale-105 hover:bg-gray-50/80 hover:text-blue-600 dark:text-gray-300 dark:hover:bg-gray-800/50 dark:hover:text-blue-400"
      >
        <Search className="size-5" />
      </button>
    )
  }

  return (
    <motion.div initial={{ width: 48 }} animate={{ width: 256 }} transition={{ duration: 0.2 }}>
      <GameSearchField
        location="navbar"
        results="floating"
        focusOnMount
        onNavigate={() => setIsExpanded(false)}
        onDismiss={() => setIsExpanded(false)}
      />
    </motion.div>
  )
}

export default NavbarExpandableSearch
