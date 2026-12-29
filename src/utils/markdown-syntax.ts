export function hasMarkdownSyntax(text: string): boolean {
  if (!text) return false

  const markdownPatterns = [
    /\*\*.*?\*\*/,
    /\*.*?\*/,
    /~~.*?~~/,
    /`.*?`/,
    /^#{1,6}\s/m,
    /^\s*[-*+]\s/m,
    /^\s*\d+\.\s/m,
    /\[.*?]\(.*?\)/,
    /^>\s/m,
    /```[\s\S]*?```/,
  ]

  return markdownPatterns.some((pattern) => pattern.test(text))
}
