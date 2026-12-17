import { readFileSync } from 'node:fs'

const forbidden = [
  /^co-authored-by:.*\b(claude|anthropic|copilot|cursor|codex|openai|chatgpt|gemini)\b/im,
  /generated (with|by) .*\b(claude|copilot|cursor|codex|chatgpt|gemini)\b/i,
  /noreply@anthropic\.com/i,
]

const messagePath = process.argv[2]
if (!messagePath) {
  console.error('Usage: check-commit-message.mjs <commit message file>')
  process.exit(2)
}

const message = readFileSync(messagePath, 'utf8')
  .split('\n')
  .filter((line) => !line.startsWith('#'))
  .join('\n')

const match = forbidden.find((pattern) => pattern.test(message))
if (match) {
  console.error('Commit message credits an AI tool. Commits are authored by the git user only.')
  process.exit(1)
}
