import Vue from '@vitejs/plugin-vue'
import path from 'path'
import { defineConfig } from 'vite'
import { assetsInclude, refuseDevServer } from '../../libs/frontend/util-vite-config/src'

// Builds the shared SSG hydration runtime (site.js) served to all statically
// generated sites at /_ps/site.js. See src/main-hydrate.ts and apps/ssg.

const resolve = (p: string): string => path.resolve(__dirname, p)

export default defineConfig({
  assetsInclude,
  resolve: {
    preserveSymlinks: true,
    tsconfigPaths: true,
  },
  build: {
    outDir: '../../dist/apps/web-site-hydrate',
    emptyOutDir: true,
    minify: 'terser',
    rollupOptions: {
      input: resolve('src/main-hydrate.ts'),
      output: {
        format: 'iife',
        // IIFE output is a single self-contained file
        entryFileNames: 'site.js',
      },
    },
  },
  optimizeDeps: {
    include: ['@sampullman/fetch-api'],
  },
  plugins: [Vue(), refuseDevServer()],
  define: {
    __VUE_OPTIONS_API__: false,
    __VUE_PROD_DEVTOOLS__: false,
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: true,
  },
})
