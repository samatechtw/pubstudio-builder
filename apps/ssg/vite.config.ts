import { tsconfigBaseAliases } from 'nx-vue3-vite'
import path from 'path'
import { defineConfig } from 'vite'
// eslint-disable-next-line @nx/enforce-module-boundaries
import { refuseDevServer } from '../../libs/frontend/util-vite-config/src'

const resolve = (p: string): string => path.resolve(__dirname, p)

export default defineConfig({
  plugins: [refuseDevServer()],
  resolve: {
    alias: tsconfigBaseAliases(__dirname),
  },
  build: {
    ssr: true,
    target: 'node24',
    outDir: '../../dist/apps/ssg',
    emptyOutDir: true,
    rolldownOptions: {
      input: {
        server: resolve('src/server.ts'),
        cli: resolve('src/cli.ts'),
      },
      output: {
        entryFileNames: '[name].mjs',
        format: 'es',
      },
    },
  },
  ssr: {
    // Bundle all deps (vue, @vue/server-renderer, libs) into the output
    noExternal: true,
  },
})
