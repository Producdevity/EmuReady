function getSafePlaceholderImageUrl(title?: string | null): string {
  const safeTitle = String(title ?? '')
    .replace(/[^ -~]/g, '')
    .replace(/[%<>(){}[\]\\/=+]/g, '')
    .trim()
    .substring(0, 15)
    .trimEnd()

  return `https://placehold.co/400x300/9ca3af/1e293b/webp?text=${encodeURIComponent(safeTitle)}`
}

export default getSafePlaceholderImageUrl
