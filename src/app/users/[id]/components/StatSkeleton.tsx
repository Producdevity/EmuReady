export function StatSkeleton() {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white/80 p-5 shadow-sm dark:border-gray-700 dark:bg-gray-900/70">
      <div className="mb-4 h-9 w-9 rounded-xl bg-gray-200 dark:bg-gray-700 animate-pulse" />
      <div className="h-8 w-24 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
      <div className="mt-2 h-4 w-16 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
      <div className="mt-3 h-3 w-20 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
    </div>
  )
}
