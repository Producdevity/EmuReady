import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

interface SourceFile {
  path: string
  text: string
}

interface Comment {
  path: string
  line: number
  text: string
}

const SOURCE_FILES = ['ts', 'tsx', 'mts', 'cts', 'js', 'jsx', 'mjs', 'cjs'].map((ext) => `*.${ext}`)

function findComments({ path, text }: SourceFile): Comment[] {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)
  const comments = new Map<number, Comment>()

  function visit(node: ts.Node) {
    const children = node.getChildren(source)
    children.forEach(visit)
    if (children.length > 0 || ts.isJsxText(node)) return
    const ranges = [
      ...(ts.getTrailingCommentRanges(text, node.pos) ?? []),
      ...(ts.getLeadingCommentRanges(text, node.pos) ?? []),
    ]
    for (const { pos, end } of ranges) {
      const line = source.getLineAndCharacterOfPosition(pos).line + 1
      comments.set(pos, { path, line, text: text.slice(pos, end).replace(/\s+/g, ' ') })
    }
  }

  visit(source)
  return [...comments.values()].sort((a, b) => a.line - b.line)
}

export function findAddedComments(before: SourceFile[], after: SourceFile[]): Comment[] {
  const known = new Map<string, number>()
  for (const { text } of before.flatMap(findComments)) known.set(text, (known.get(text) ?? 0) + 1)
  return after.flatMap(findComments).filter(({ text }) => {
    const left = known.get(text) ?? 0
    known.set(text, left - 1)
    return left <= 0
  })
}

function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

function readFiles(commit: string, base: string, changes: 'AM' | 'MD'): SourceFile[] {
  const options = ['--name-only', '--no-renames', '-z', `--diff-filter=${changes}`]
  return git('diff', ...options, base, 'HEAD', '--', ...SOURCE_FILES)
    .split('\0')
    .filter(Boolean)
    .map((path) => ({ path, text: git('show', `${commit}:${path}`) }))
}

function report(comments: Comment[]): void {
  const title = `${comments.length} new or changed comments`
  console.log([title, ...comments.map((c) => `${c.path}:${c.line}  ${c.text}`)].join('\n'))

  const summaryFile = process.env.GITHUB_STEP_SUMMARY
  if (!summaryFile) return
  const items = comments.map((c) => `\n${c.path}:${c.line}\n\n    ${c.text}\n`)
  appendFileSync(summaryFile, `### ${title}\n${items.join('')}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = git('merge-base', process.argv[2] ?? 'origin/staging', 'HEAD').trim()
  report(findAddedComments(readFiles(base, base, 'MD'), readFiles('HEAD', base, 'AM')))
}
