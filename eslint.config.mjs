import nx from '@nx/eslint-plugin'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import vue from 'eslint-plugin-vue'
import importX from 'eslint-plugin-import-x'
import prettier from 'eslint-config-prettier/flat'

export default defineConfigWithVueTs(
  {
    ignores: ['**/dist/**', '**/coverage/**', '**/node_modules/**', '**/target/**'],
  },
  ...vue.configs['flat/recommended'],
  vueTsConfigs.recommended,
  prettier,

  {
    files: ['{apps,libs}/**/*.{js,ts}'],
    plugins: { '@nx': nx },
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          ignoredCircularDependencies: [
            ['frontend-feature-build-event', 'frontend-feature-vue-component'],
            ['frontend-feature-build-event', 'frontend-feature-site-assets'],
            ['frontend-feature-build-event', 'frontend-feature-build-overlay'],
            ['frontend-feature-render-builder', 'frontend-ui-widgets'],
            ['frontend-feature-render-builder', 'frontend-feature-build-overlay'],
          ],
          depConstraints: [
            {
              sourceTag: 'scope:frontend',
              onlyDependOnLibsWithTags: ['scope:frontend', 'scope:shared'],
            },
            {
              sourceTag: 'scope:web-site',
              onlyDependOnLibsWithTags: [
                'scope:web-site',
                'scope:frontend',
                'scope:shared',
              ],
            },
            {
              sourceTag: 'scope:web-admin',
              onlyDependOnLibsWithTags: [
                'scope:web-admin',
                'scope:frontend',
                'scope:shared',
              ],
            },
            {
              sourceTag: 'scope:e2e',
              onlyDependOnLibsWithTags: [
                'scope:e2e',
                'scope:web-site',
                'scope:web-admin',
                'scope:frontend',
                'scope:shared',
              ],
            },
            {
              sourceTag: 'scope:backend',
              onlyDependOnLibsWithTags: ['scope:backend', 'scope:shared'],
            },
            {
              sourceTag: 'scope:api',
              onlyDependOnLibsWithTags: ['scope:api', 'scope:backend', 'scope:shared'],
            },
            {
              sourceTag: 'scope:db-api',
              onlyDependOnLibsWithTags: ['scope:db-api', 'scope:backend', 'scope:shared'],
            },
            {
              sourceTag: 'scope:jobs',
              onlyDependOnLibsWithTags: ['scope:jobs', 'scope:backend', 'scope:shared'],
            },
            {
              sourceTag: 'scope:db-jobs',
              onlyDependOnLibsWithTags: [
                'scope:db-jobs',
                'scope:backend',
                'scope:shared',
              ],
            },
            { sourceTag: 'scope:shared', onlyDependOnLibsWithTags: ['scope:shared'] },
            {
              sourceTag: 'type:app',
              onlyDependOnLibsWithTags: [
                'type:feature',
                'type:ui',
                'type:data-access',
                'type:util',
                'type:type',
              ],
            },
            {
              sourceTag: 'type:feature',
              onlyDependOnLibsWithTags: [
                'type:feature',
                'type:ui',
                'type:data-access',
                'type:domain',
                'type:util',
                'type:type',
              ],
            },
            {
              sourceTag: 'type:ui',
              onlyDependOnLibsWithTags: [
                'type:feature',
                'type:ui',
                'type:util',
                'type:type',
              ],
            },
            {
              sourceTag: 'type:data-access',
              onlyDependOnLibsWithTags: [
                'type:data-access',
                'type:domain',
                'type:util',
                'type:type',
              ],
            },
            {
              sourceTag: 'type:domain',
              onlyDependOnLibsWithTags: ['type:domain', 'type:util', 'type:type'],
            },
            {
              sourceTag: 'type:util',
              onlyDependOnLibsWithTags: ['type:ui', 'type:util', 'type:type'],
            },
            { sourceTag: 'type:type', onlyDependOnLibsWithTags: ['type:type'] },
          ],
        },
      ],
    },
  },
  {
    files: ['{apps,libs}/**/*.{ts,js,vue}'],
    plugins: { 'import-x': importX },
    settings: {
      'import-x/resolver': { node: { extensions: ['.js', '.ts', '.vue', '.json'] } },
    },
    rules: {
      'no-console': 'off',
      'no-debugger': process.env.NODE_ENV === 'prod' ? 'error' : 'off',
      'padded-blocks': 'off',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      'no-multiple-empty-lines': ['error', { max: 1 }],
      'keyword-spacing': ['error', { after: true }],
      'no-param-reassign': [2, { props: false }],
      'object-curly-newline': [
        'error',
        {
          consistent: true,
          multiline: true,
        },
      ],
      'no-extra-boolean-cast': 'error',
      'import-x/extensions': [
        'error',
        'never',
        {
          ignorePackages: true,
          pathGroupOverrides: [{ pattern: '**/*[?]raw', action: 'ignore' }],
          pattern: {
            js: 'always',
            vue: 'always',
            json: 'always',
            form: 'always',
            png: 'always',
            webm: 'always',
            svg: 'always',
            jpg: 'always',
            mp3: 'always',
            mp4: 'always',
          },
        },
      ],
      'vue/attribute-hyphenation': ['error', 'never'],
      'vue/no-v-html': 'off',
      'vue/v-on-event-hyphenation': 'off',
    },
  },
  {
    files: ['apps/api-site-test/**/*.{ts,js,vue}'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  {
    files: ['apps/web-site/**/*.{ts,js,vue}'],
    rules: {
      'vue/multi-word-component-names': ['error', { ignores: ['Info', 'Spinner'] }],
    },
  },
  {
    files: ['libs/frontend/feature-build/**/*.{ts,js,vue}'],
    rules: {
      '@typescript-eslint/no-duplicate-enum-values': 'off',
      'vue/multi-word-component-names': ['error', { ignores: ['Build'] }],
    },
  },
  {
    files: ['libs/frontend/feature-render-builder/**/*.{ts,js,vue}'],
    rules: {
      '@typescript-eslint/no-duplicate-enum-values': 'off',
      'vue/multi-word-component-names': ['error', { ignores: ['Build'] }],
    },
  },
  {
    files: ['libs/frontend/feature-site-assets/**/*.{ts,js,vue}'],
    rules: { 'vue/multi-word-component-names': 'off' },
  },
  {
    files: ['libs/frontend/ui-widgets/**/*.{ts,js,vue}'],
    rules: { 'vue/multi-word-component-names': ['error', { ignores: ['Launch'] }] },
  },
  {
    files: ['libs/frontend/ui-widgets/**/*.vue'],
    rules: { 'vue/multi-word-component-names': 'off' },
  },
  {
    files: [
      'libs/frontend/data-access-web-store/**/*.{ts,js,vue}',
      'libs/shared/type-api-local-site/**/*.{ts,js,vue}',
      'libs/shared/type-api-platform-site-asset/**/*.{ts,js,vue}',
      'libs/shared/type-api-platform-site/**/*.{ts,js,vue}',
      'libs/shared/type-api-platform-template/**/*.{ts,js,vue}',
      'libs/shared/type-api-site-custom-data/**/*.{ts,js,vue}',
      'libs/shared/type-api-site-sites/**/*.{ts,js,vue}',
      'libs/shared/type-command-data/**/*.{ts,js,vue}',
      'libs/shared/type-site/**/*.{ts,js,vue}',
    ],
    rules: { '@typescript-eslint/no-empty-object-type': 'off' },
  },
  {
    files: [
      'libs/frontend/feature-login/**/*.{ts,js,vue}',
      'libs/frontend/feature-site-error/**/*.{ts,js,vue}',
      'libs/frontend/feature-site-settings/**/*.{ts,js,vue}',
      'libs/frontend/feature-site-translations/**/*.{ts,js,vue}',
      'libs/frontend/feature-sites/**/*.{ts,js,vue}',
    ],
    rules: { 'vue/multi-word-component-names': ['error', { ignores: ['Sites'] }] },
  },
  {
    files: [
      'libs/frontend/ui-build/**/*.{ts,js,vue}',
      'libs/frontend/ui-runtime/**/*.{ts,js,vue}',
    ],
    rules: { 'vue/multi-word-component-names': ['error', { ignores: ['Build'] }] },
  },
)
