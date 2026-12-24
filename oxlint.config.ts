import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { defineConfig, type DummyRuleMap } from 'oxlint'

type Selector = { selector: string; message: string }

const featureNames = readdirSync('./src/features', { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)

const featureScopeNames = new Set(['client', 'components', 'hooks', 'server', 'shared', 'utils'])

function hasFeatureScopeDirectory(featurePath: string) {
  if (!existsSync(featurePath)) return false

  return readdirSync(featurePath, { withFileTypes: true }).some(
    (entry) => entry.isDirectory() && featureScopeNames.has(entry.name),
  )
}

const featureModuleNames = featureNames.flatMap((featureName) =>
  readdirSync(`./src/features/${featureName}`, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !featureScopeNames.has(entry.name))
    .map((entry) => `${featureName}/${entry.name}`),
)

const featureLayerRootNames = [
  ...featureNames.filter((featureName) =>
    hasFeatureScopeDirectory(`./src/features/${featureName}`),
  ),
  ...featureModuleNames,
]

const featureBoundaryZones = [
  ...featureNames.map((featureName) => ({
    target: `./src/features/${featureName}`,
    from: './src/features',
    except: [`./${featureName}`],
    message: 'Features must not import from other features. Compose features at the route layer.',
  })),
  ...featureModuleNames.map((featureModuleName) => {
    const [domainName, moduleName] = featureModuleName.split('/')
    return {
      target: `./src/features/${featureModuleName}`,
      from: `./src/features/${domainName}`,
      except: [`./${moduleName}`, './shared', './server'],
      message:
        'Feature modules must not import from sibling modules. Extract shared domain code or compose modules at the route layer.',
    }
  }),
  ...featureModuleNames.flatMap((featureModuleName) => {
    const [domainName] = featureModuleName.split('/')
    return ['client', 'shared'].map((layer) => ({
      target: `./src/features/${featureModuleName}/${layer}`,
      from: `./src/features/${domainName}/server`,
      message: 'Only the server layer of a feature module may import the domain server code.',
    }))
  }),
  ...featureLayerRootNames.flatMap((root) => [
    {
      target: `./src/features/${root}/shared`,
      from: `./src/features/${root}`,
      except: ['./shared'],
      message: 'Feature shared code must not import from client, server, or workflow layers.',
    },
    {
      target: `./src/features/${root}/client`,
      from: `./src/features/${root}/server`,
      message: 'Feature client code must not import server code.',
    },
    {
      target: `./src/features/${root}/client`,
      from: './src/server',
      message: 'Feature client code must not import app-wide server code.',
    },
    {
      target: `./src/features/${root}/server`,
      from: `./src/features/${root}/client`,
      message: 'Feature server code must not import client code.',
    },
    {
      target: `./src/features/${root}/shared`,
      from: './src/server',
      message: 'Feature shared code must stay client-safe and must not import server utilities.',
    },
  ]),
  {
    target: './src/features',
    from: './src/app',
    message:
      'Feature modules must not import from Next.js app routes. Compose features in app routes.',
  },
]

function userRelationNames() {
  const schema = readFileSync('./prisma/schema.prisma', 'utf8')
  const fields = [...schema.matchAll(/^model \w+ \{([\s\S]*?)^\}/gm)].flatMap((model) =>
    model[1]
      .split('\n')
      .map((line) => line.trim().split(/\s+/))
      .filter(([name, type]) => name && type && /^\w+$/.test(name)),
  )
  const scalarNames = new Set(
    fields.filter(([, type]) => !/^User\??$/.test(type)).map(([name]) => name),
  )
  return [
    ...new Set(
      fields
        .filter(([name, type]) => /^User\??$/.test(type) && !scalarNames.has(name))
        .map(([name]) => name),
    ),
  ]
}

const wholeUserRelation: Selector = {
  selector: `Property[key.name=/^(${userRelationNames().join('|')})$/][value.value=true]`,
  message:
    'Select the User fields you need, such as USER_PUBLIC_IDENTITY_SELECT; a whole User row includes private fields.',
}

const zAny: Selector = {
  selector: "CallExpression[callee.object.name='z'][callee.property.name='any']",
  message: 'Describe the shape with a real schema instead of z.any().',
}

const inlineProcedureSchema: Selector = {
  selector:
    "CallExpression[callee.property.name=/^(input|output)$/] > CallExpression[callee.object.name='z']",
  message: "Move the schema to the feature's shared/*.schemas.ts (or src/schemas) and import it.",
}

const rawAppError: Selector = {
  selector: 'NewExpression[callee.name=/^(TRPCError|DomainError)$/]',
  message: 'Throw AppError or ResourceError from @/lib/errors.',
}

const topLevelArrowFunction: Selector = {
  selector:
    'Program > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression, Program > ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression',
  message: 'Use a function declaration for top-level functions.',
}

const destructuredProps: Selector = {
  selector:
    'FunctionDeclaration[id.name=/^[A-Z]/] > ObjectPattern.params, VariableDeclarator[id.name=/^[A-Z]/] > ArrowFunctionExpression > ObjectPattern.params',
  message: 'Take props as `props: Props` and read them as props.foo.',
}

const inlinePropsType: Selector = {
  selector:
    "FunctionDeclaration[id.name=/^[A-Z]/] > Identifier.params[name='props'] > TSTypeAnnotation > TSTypeLiteral",
  message: 'Name the props type of a component Props.',
}

const destructuredPropsInBody: Selector = {
  selector:
    "VariableDeclarator[init.type='Identifier'][init.name='props'] > ObjectPattern.id:not(:has(> RestElement))",
  message: 'Read props as props.foo. Destructure props only to collect ...rest for forwarding.',
}

const jsxContent = ':matches(JSXElement, JSXFragment) > JSXExpressionContainer'
const conditionalTextMessage =
  'Build the whole text in one string or give this part its own element. Conditional text crashes translated pages.'
const conditionalText: Selector[] = [
  {
    selector: `${jsxContent} > LogicalExpression[operator='&&'] > :matches(Literal, TemplateLiteral).right`,
    message: conditionalTextMessage,
  },
  {
    selector: `${jsxContent} > ConditionalExpression > Literal[value='']`,
    message: conditionalTextMessage,
  },
  {
    selector: `${jsxContent} > ConditionalExpression:has(> :matches(Literal[value=/./], TemplateLiteral)) > Literal[raw='null']`,
    message: conditionalTextMessage,
  },
]

const rawFormFields: Selector[] = [
  {
    selector: "JSXOpeningElement[name.name='select']",
    message: 'Use Select, or Autocomplete for long lists, from @/components/ui.',
  },
  {
    selector: "JSXOpeningElement[name.name='textarea']",
    message: 'Use TextArea from @/components/ui.',
  },
  {
    selector:
      "JSXOpeningElement[name.name='input']:not(:has(JSXAttribute[name.name='type'][value.value=/^(file|hidden|range)$/]))",
    message: 'Use Input, Checkbox or Toggle from @/components/ui.',
  },
]

const rawServerError: Selector = {
  selector: "ThrowStatement > NewExpression[callee.name='Error']",
  message: 'Throw AppError or ResourceError from @/lib/errors.',
}

const routerPrismaQueryMessage =
  'Routers call a service or repository; keep Prisma queries in repositories.'
const routerPrismaAliasMessage =
  'Pass ctx.prisma straight to a create…Service or repository factory; do not keep it in a variable.'

const routerPrismaAccess: Selector[] = [
  {
    selector:
      "MemberExpression:matches([object.property.name='prisma'], [object.property.value='prisma'])",
    message: routerPrismaQueryMessage,
  },
  {
    selector: "MemberExpression[object.type='Identifier'][object.name='prisma']",
    message: routerPrismaQueryMessage,
  },
  {
    selector:
      ":matches(VariableDeclarator[init.property.name='prisma'], AssignmentExpression[right.property.name='prisma'], ObjectPattern > Property[key.name='prisma'])",
    message: routerPrismaAliasMessage,
  },
  {
    selector:
      ":matches(TSTypeReference[typeName.name='PrismaClient'], TSQualifiedName[right.name='TransactionClient'])",
    message: routerPrismaQueryMessage,
  },
  {
    selector:
      "CallExpression[callee.object.object.type='Identifier'][callee.property.name=/^(findUnique|findUniqueOrThrow|findFirst|findFirstOrThrow|findMany|create|createMany|createManyAndReturn|update|updateMany|updateManyAndReturn|upsert|delete|deleteMany|aggregate|groupBy|count)$/]",
    message: routerPrismaQueryMessage,
  },
  {
    selector:
      'MemberExpression[property.name=/^[$](transaction|queryRaw|queryRawTyped|queryRawUnsafe|executeRaw|executeRawUnsafe)$/]',
    message: routerPrismaQueryMessage,
  },
  {
    selector: 'CallExpression[callee.name=/^with[A-Za-z]*Transaction$/]',
    message: 'Open transactions in a service, not in a router.',
  },
]

const routerInlineService: Selector = {
  selector:
    'NewExpression:matches([callee.name=/Service$/], [callee.property.name=/Service$/], [callee.property.value=/Service$/])',
  message: 'Build the service with its create…Service(prisma) factory, next to the service.',
}

const legacyRepositoryBase: Selector = {
  selector: "ClassDeclaration[superClass.name='BaseRepository']",
  message: 'Extend PrismaRepository or PrismaWriteRepository from @/server/persistence.',
}

const reportWordingMessage =
  'Say "Compatibility Report", "Handheld Report" or "PC Report" in text, not "listing".'
const sentenceWithListing = String.raw`/^(?=[^]*\s)[^]*\blistings?\b(?!\.\w)/i`
const textProp =
  'JSXAttribute[name.name=/(alt|content|description|heading|hint|label|message|placeholder|prompt|(?<!con)text|title|tooltip)$/i]'
const shownExpression = `:matches(JSXElement, JSXFragment, ${textProp}) > JSXExpressionContainer`
const listingAlone = 'Literal[value=/^listings?$/i]'
const reportWording: Selector[] = [
  String.raw`JSXText[value=/\blistings?\b/i]`,
  `Literal[value=${sentenceWithListing}]`,
  `TemplateElement[value.raw=${sentenceWithListing}]`,
  `${textProp} > ${listingAlone}`,
  `${shownExpression} > ${listingAlone}`,
  `${shownExpression} > ConditionalExpression > ${listingAlone}.consequent`,
  `${shownExpression} > ConditionalExpression > ${listingAlone}.alternate`,
  `${shownExpression} > LogicalExpression > ${listingAlone}.right`,
].map((selector) => ({ selector, message: reportWordingMessage }))

const sourceRules = [
  zAny,
  inlineProcedureSchema,
  rawAppError,
  topLevelArrowFunction,
  wholeUserRelation,
  ...reportWording,
]
const componentRules = [
  ...sourceRules,
  destructuredProps,
  inlinePropsType,
  destructuredPropsInBody,
  ...conditionalText,
]
const featureServerRules = [...sourceRules, rawServerError, legacyRepositoryBase]

function restrictSyntax(selectors: Selector[]): DummyRuleMap {
  return { 'eslint-js/no-restricted-syntax': ['error', ...selectors] }
}

const analyticsMessage = 'Use trackEvent or trackPageView from @/lib/analytics.'
const confirmMessage = 'Use useConfirmDialog from @/components/ui.'

function restrictBrowserGlobals(options: { analytics: boolean }): DummyRuleMap {
  return {
    'no-restricted-globals': [
      'error',
      { name: 'confirm', message: confirmMessage },
      ...(options.analytics
        ? [
            { name: 'gtag', message: analyticsMessage },
            { name: 'dataLayer', message: analyticsMessage },
          ]
        : []),
    ],
    'no-restricted-properties': [
      'error',
      { object: 'window', property: 'confirm', message: confirmMessage },
      ...(options.analytics
        ? [
            { object: 'window', property: 'gtag', message: analyticsMessage },
            { object: 'window', property: 'dataLayer', message: analyticsMessage },
          ]
        : []),
    ],
  }
}

const serverOnlyImports = [
  ...builtinModules,
  'server-only',
  'jsdom',
  'next/cache',
  'next/headers',
  'next/server',
  '@clerk/backend',
  '@clerk/nextjs/server',
  '@orm/client',
  '@trpc/server',
]
const serverOnlyImportGroups = ['node:*', '@aws-sdk/*', '@prisma/*', '@trpc/server/*']
const serverOnlyMessage = 'This code also runs in the browser. Import server libraries in server/.'

const testFiles = ['**/*.test.{ts,tsx}', '**/*.spec.{ts,tsx}', 'tests/**/*.{ts,tsx}']

export default defineConfig({
  plugins: ['typescript', 'react', 'nextjs', 'import', 'jsx-a11y'],
  jsPlugins: [
    { name: 'eslint-js', specifier: 'oxlint-plugin-eslint' },
    { name: 'import-js', specifier: 'eslint-plugin-import' },
    './lint/emuready.plugin.mjs',
  ],
  categories: { correctness: 'error' },
  options: {
    typeAware: true,
    denyWarnings: true,
    reportUnusedDisableDirectives: 'error',
  },
  env: { browser: true, node: true, es2024: true },
  settings: {
    'import/internal-regex': '^(@/|~/|@orm(?:/.*)?$)',
    'import/resolver': {
      typescript: { project: './tsconfig.json' },
      node: { extensions: ['.js', '.jsx', '.ts', '.tsx'] },
    },
    react: { linkComponents: ['Link'] },
  },
  ignorePatterns: [
    '**/.agents/**',
    '.claude/**',
    '.next/**',
    'coverage/**',
    'next-env.d.ts',
    'notes/**',
    'prisma/generated/**',
    'public/**',
    'test-results/**',
  ],
  rules: {
    'emuready/no-disable-directives': 'error',
    'emuready/no-parent-imports': 'error',
    'emuready/todo-needs-issue': 'error',
    'react/no-multi-comp': 'error',
    'prefer-template': 'error',
    'no-unused-vars': [
      'error',
      { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
    ],
    'typescript/array-type': ['error', { default: 'array' }],
    'typescript/ban-ts-comment': 'error',
    'typescript/consistent-type-imports': [
      'error',
      { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
    ],
    'typescript/no-deprecated': 'error',
    'typescript/no-explicit-any': 'error',
    'typescript/no-empty-object-type': 'error',
    'typescript/no-non-null-assertion': 'error',
    'typescript/no-require-imports': 'error',
    'typescript/no-unsafe-function-type': 'error',
    'typescript/no-unsafe-type-assertion': 'error',
    'typescript/no-wrapper-object-types': 'error',
    'typescript/prefer-as-const': 'error',
    'react/rules-of-hooks': 'error',
    'react/exhaustive-deps': 'error',
    'react/purity': 'error',
    'react/static-components': 'error',
    'react/immutability': 'error',
    'react/incompatible-library': 'error',
    'react/preserve-manual-memoization': 'error',
    'react/refs': 'error',
    'react/set-state-in-effect': 'error',
    'react/set-state-in-render': 'error',
    'react/use-memo': 'error',
    'react/globals': 'error',
    'react/error-boundaries': 'error',
    'nextjs/no-html-link-for-pages': 'error',
    'nextjs/no-img-element': 'error',
    'nextjs/no-sync-scripts': 'error',
    'nextjs/inline-script-id': 'error',
    'nextjs/no-assign-module-variable': 'error',
    'jsx-a11y/alt-text': ['error', { elements: ['img'], img: ['Image'] }],
    'jsx-a11y/aria-props': 'error',
    'jsx-a11y/aria-proptypes': 'error',
    'jsx-a11y/aria-unsupported-elements': 'error',
    'jsx-a11y/role-has-required-aria-props': 'error',
    'jsx-a11y/role-supports-aria-props': 'error',
    'typescript/no-floating-promises': 'error',
    'typescript/unbound-method': 'error',
    'jsx-a11y/click-events-have-key-events': 'error',
    'jsx-a11y/control-has-associated-label': 'error',
    'jsx-a11y/interactive-supports-focus': 'error',
    'jsx-a11y/label-has-associated-control': 'error',
    'jsx-a11y/no-noninteractive-element-interactions': 'error',
    'jsx-a11y/no-static-element-interactions': 'error',
    'jsx-a11y/prefer-tag-over-role': 'error',
    // TypeScript already checks namespace members, and this rule misreads @sentry/nextjs exports.
    'import/namespace': 'off',
    'import/first': 'error',
    'import/no-duplicates': 'error',
    'import-js/order': [
      'error',
      {
        groups: ['builtin', 'external', 'internal', ['parent', 'sibling'], 'index', 'type'],
        pathGroups: [
          { pattern: '@/**', group: 'internal', position: 'before' },
          { pattern: '~/**', group: 'internal', position: 'before' },
          { pattern: '@orm', group: 'internal', position: 'after' },
          { pattern: '@orm/**', group: 'internal', position: 'after' },
          { pattern: './**.module.css', group: 'sibling', position: 'after' },
          { pattern: './**.css', group: 'sibling', position: 'after' },
        ],
        pathGroupsExcludedImportTypes: ['type'],
        'newlines-between': 'never',
        alphabetize: { order: 'asc', caseInsensitive: true },
        distinctGroup: false,
      },
    ],
    'import-js/no-restricted-paths': ['error', { zones: featureBoundaryZones }],
  },
  overrides: [
    {
      files: ['src/**/*.{ts,tsx}'],
      rules: { ...restrictSyntax(sourceRules), ...restrictBrowserGlobals({ analytics: true }) },
    },
    {
      files: ['src/**/*.tsx'],
      rules: restrictSyntax([...componentRules, ...rawFormFields]),
    },
    {
      files: ['src/components/ui/form/**/*.tsx'],
      rules: restrictSyntax(componentRules),
    },
    {
      files: ['src/features/**/server/**/*.ts'],
      rules: restrictSyntax(featureServerRules),
    },
    {
      files: ['src/features/**/server/**/*.router.ts'],
      rules: restrictSyntax([...featureServerRules, ...routerPrismaAccess, routerInlineService]),
    },
    {
      files: ['src/server/api/routers/**/*.ts'],
      rules: restrictSyntax([...sourceRules, ...routerPrismaAccess, routerInlineService]),
    },
    {
      files: ['src/lib/errors.ts', 'src/server/api/trpc-errors.ts'],
      rules: restrictSyntax(sourceRules.filter((rule) => rule !== rawAppError)),
    },
    {
      files: [
        'src/lib/**/*.{ts,tsx}',
        'src/features/**/server/**/*.ts',
        'src/server/repositories/**/*.ts',
        'src/server/services/**/*.ts',
      ],
      excludeFiles: ['**/*.router.ts', ...testFiles],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: ['@trpc/server', '@trpc/server/*'],
                message:
                  'Only routers and src/server/api use tRPC. Throw AppError or ResourceError.',
              },
            ],
          },
        ],
      },
    },
    {
      files: [
        'src/features/**/{client,shared}/**/*.{ts,tsx}',
        'src/shared/**/*.{ts,tsx}',
        'src/schemas/**/*.ts',
      ],
      excludeFiles: testFiles,
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: serverOnlyImports.map((name) => ({ name, message: serverOnlyMessage })),
            patterns: [{ group: serverOnlyImportGroups, message: serverOnlyMessage }],
          },
        ],
      },
    },
    {
      files: ['src/**/persistence/**/*.ts'],
      rules: { 'emuready/persistence-file-names': 'error' },
    },
    {
      files: ['src/app/admin/**/{page,layout,template,default}.tsx', 'src/app/admin/**/route.ts'],
      rules: { 'emuready/require-admin-auth': 'error' },
    },
    // require-admin-auth keeps the sign-in check in the route file, next to its Suspense wrapper.
    {
      files: ['src/app/admin/**/{page,layout}.tsx'],
      rules: { 'react/no-multi-comp': 'off' },
    },
    {
      files: ['src/lib/analytics/**', 'src/components/GoogleTag.tsx'],
      rules: restrictBrowserGlobals({ analytics: false }),
    },
    {
      // The picker is the WAI-ARIA combobox and listbox pattern: options take no focus and the
      // trigger or search field handles keys. These rules only accept a native select.
      files: ['src/components/ui/form/combobox/**/*.tsx'],
      rules: {
        'jsx-a11y/prefer-tag-over-role': 'off',
        'jsx-a11y/click-events-have-key-events': 'off',
        'jsx-a11y/interactive-supports-focus': 'off',
      },
    },
    {
      files: testFiles,
      rules: {
        ...restrictSyntax([zAny, topLevelArrowFunction]),
        ...restrictBrowserGlobals({ analytics: false }),
        'nextjs/no-img-element': 'off',
        'react/no-multi-comp': 'off',
        'typescript/no-non-null-assertion': 'off',
        'typescript/no-unsafe-type-assertion': 'off',
      },
    },
  ],
})
