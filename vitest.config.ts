import { defineConfig } from 'vitest/config'

const suites = [
  { name: 'commands', libs: ['data-access-command', 'feature-agent-tools'] },
  {
    name: 'editor',
    libs: ['feature-build', 'feature-copy-paste'],
    environment: 'happy-dom',
  },
  { name: 'render', libs: ['feature-render'] },
]

const specs = (lib: string) => `libs/frontend/${lib}/src/**/*.spec.ts`

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: [
            'libs/*/*/src/**/*.spec.ts',
            'apps/ssg/src/**/*.spec.ts',
            'examples/showcases/*.spec.ts',
          ],
          exclude: suites.flatMap(({ libs }) => libs.map(specs)),
        },
      },
      ...suites.map(({ name, libs, environment }) => ({
        extends: true as const,
        test: {
          name,
          environment,
          include: libs.map(specs),
          setupFiles: [`libs/test/${name}.ts`],
        },
      })),
    ],
  },
})
