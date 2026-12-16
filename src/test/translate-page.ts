/** Replaces text the way Chrome's page translation does: the text nodes React made are detached. */
export function translatePage(root: Node = document.body) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const texts: Text[] = []
  while (walker.nextNode()) {
    if (walker.currentNode instanceof Text) texts.push(walker.currentNode)
  }

  for (const text of texts) {
    if (!text.data.trim() || text.parentElement?.closest('font')) continue
    const outer = document.createElementNS('http://www.w3.org/1999/xhtml', 'font')
    const inner = document.createElementNS('http://www.w3.org/1999/xhtml', 'font')
    inner.textContent = text.data
    outer.append(inner)
    text.replaceWith(outer)
  }
}
