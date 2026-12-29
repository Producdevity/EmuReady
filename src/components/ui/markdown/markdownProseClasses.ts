export const MARKDOWN_PROSE_CLASSES = [
  'prose max-w-none overflow-hidden text-ink wrap-anywhere',
  'prose-headings:text-ink prose-strong:text-ink prose-li:marker:text-soft',
  'prose-code:rounded-sm prose-code:bg-well prose-code:px-1 prose-code:py-0.5 prose-code:break-all prose-code:text-ink',
  'prose-code:before:content-none prose-code:after:content-none',
  'prose-pre:bg-well prose-pre:text-ink',
  'prose-blockquote:border-accent prose-blockquote:text-soft',
  'prose-a:text-accent prose-a:underline-offset-3 prose-hr:border-line',
  'prose-th:text-ink prose-tr:border-line prose-thead:border-line',
  '[&>:first-child]:mt-0 [&>:last-child]:mb-0',
] as const
