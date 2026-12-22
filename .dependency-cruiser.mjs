const scopes = {
  frontend: ['frontend', 'shared'],
  shared: ['shared'],
}

const types = {
  feature: ['feature', 'ui', 'data-access', 'util', 'type'],
  ui: ['feature', 'ui', 'util', 'type'],
  'data-access': ['data-access', 'util', 'type'],
  util: ['ui', 'util', 'type'],
  type: ['type'],
}

// Existing cycles in the editor. Keep checking each library for new cyclic dependencies.
const cycles = {
  'feature-build-event': [
    'feature-build-overlay',
    'feature-site-assets',
    'feature-vue-component',
  ],
  'feature-build-overlay': [
    'feature-build-event',
    'feature-render-builder',
    'feature-site-assets',
    'ui-widgets',
  ],
  'feature-render-builder': ['feature-build-overlay', 'ui-widgets'],
  'feature-site-assets': ['feature-render-builder', 'ui-widgets'],
  'feature-vue-component': ['feature-render-builder', 'ui-widgets'],
  'ui-widgets': ['feature-build-event'],
}

const sources = (names) => `^libs/frontend/(${names.join('|')})/src$`
const libs = '^libs/'

const sourcePath = '^(apps/[^/]+|libs/[^/]+/[^/]+)/(src|test)/'
const scopesPattern = Object.keys(scopes).join('|')
const typesPattern = Object.keys(types).join('|')

export default {
  forbidden: [
    {
      name: 'use-library-scope-and-type',
      severity: 'error',
      from: {},
      to: {
        path: `${libs}[^/]+/[^/]+/src/`,
        pathNot: `${libs}(${scopesPattern})/(${typesPattern})-[^/]+/src/`,
      },
    },
    ...Object.entries(scopes).map(([scope, allowed]) => ({
      name: `scope-${scope}`,
      severity: 'error',
      from: { path: `^libs/${scope}/` },
      to: { path: `${libs}(?!(${allowed.join('|')})/)` },
    })),
    ...Object.entries(types).map(([type, allowed]) => ({
      name: `type-${type}`,
      severity: 'error',
      from: {
        path: `^libs/[^/]+/${type}-[^/]+/src/`,
        pathNot: '^libs/frontend/ui-build/.*[.]vue$',
      },
      to: {
        path: `${libs}[^/]+/(?!(${allowed.join('|')})-)`,
      },
    })),
    // Editor controls dispatch commands and read the web store directly.
    {
      name: 'ui-build-data-access',
      severity: 'error',
      from: { path: '^libs/frontend/ui-build/src/.*[.]vue$' },
      to: {
        path: '^libs/[^/]+/data-access-',
        pathNot: '^libs/frontend/data-access-(command|web-store)/',
      },
    },
    {
      name: 'no-app-imports',
      severity: 'error',
      from: { path: '^(apps/[^/]+|libs/[^/]+/[^/]+)/' },
      to: { path: '^apps/', pathNot: '^$1/' },
    },
    {
      name: 'use-library-aliases',
      severity: 'error',
      from: { path: sourcePath },
      to: { path: libs, pathNot: '^$1/', dependencyTypesNot: ['aliased'] },
    },
    {
      name: 'public-entry-points',
      severity: 'error',
      from: { path: sourcePath },
      to: {
        path: `${libs}[^/]+/[^/]+/`,
        pathNot: ['^$1/', `${libs}[^/]+/[^/]+/src/index[.]ts$`, '/ui-assets/src/'],
      },
    },
    {
      name: 'resolve-library-imports',
      severity: 'error',
      from: {},
      to: { path: '^@pubstudio/', couldNotResolve: true },
    },
    {
      name: 'no-library-cycles',
      severity: 'error',
      scope: 'folder',
      from: { path: '^libs/[^/]+/[^/]+/src$', pathNot: sources(Object.keys(cycles)) },
      to: { circular: true },
    },
    ...Object.entries(cycles).map(([source, allowed]) => ({
      name: `no-new-cycles-${source}`,
      severity: 'error',
      scope: 'folder',
      from: { path: sources([source]) },
      to: { circular: true, pathNot: sources(allowed) },
    })),
  ],
  options: {
    tsConfig: { fileName: 'tsconfig.base.json' },
    tsPreCompilationDeps: true,
    doNotFollow: { path: '(^|/)node_modules/' },
    exclude: { path: '(^|/)(dist|coverage|node_modules)/' },
  },
}
