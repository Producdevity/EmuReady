import { useEffect, useState } from 'react'

export function useTimeLimit(milliseconds: number): boolean {
  const [isOver, setIsOver] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setIsOver(true), milliseconds)
    return () => clearTimeout(timer)
  }, [milliseconds])

  return isOver
}
