const disableDirective = /^\s*(?:eslint|oxlint)-disable|^\s*@ts-(?:ignore|expect-error|nocheck)\b/

const noDisableDirectives = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow comments that switch off lint or type checks.' },
    messages: {
      directive: 'Fix the reported problem instead of switching the check off.',
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (disableDirective.test(comment.value)) {
            context.report({ loc: comment.loc, messageId: 'directive' })
          }
        }
      },
    }
  },
}

export default {
  meta: { name: 'emuready' },
  rules: { 'no-disable-directives': noDisableDirectives },
}
