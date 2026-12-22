import libAssetsPlugin from '@laynezh/vite-plugin-lib-assets'
import Vue from '@vitejs/plugin-vue'
import path from 'path'
import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'
import { declarationAliases } from '../util-vite-config/src/declaration-aliases'
import { assetsInclude } from '../../../libs/frontend/util-vite-config/src'

const resolve = (p: string): string => path.resolve(__dirname, p)

export default defineConfig({
  assetsInclude,
  plugins: [
    Vue(),
    dts({ bundleTypes: true, pathsToAliases: false, aliases: declarationAliases }),
    libAssetsPlugin({
      limit: 1024 * 4,
      include: /\.(pdf|jpg|jpeg|png|webm|mp4|svg|ttf|woff|woff2)$/,
    }),
  ],
  resolve: {
    tsconfigPaths: true,
    alias: {
      '@theme/': `${resolve('../ui-theme/src')}/`,
      '@frontend-assets/': `${resolve('../ui-assets/src')}/`,
    },
  },
  build: {
    outDir: './dist',
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: resolve('./src/index.ts'),
      name: 'pubstudio-builder',
      fileName: (format) => `pubstudio-builder.${format}.js`,
    },
    rollupOptions: {
      // externalize deps that shouldn't be bundled
      external: ['vue', 'petite-vue-i18n'],
      output: {
        // globals to use in the UMD build for externalized deps
        globals: {
          vue: 'Vue',
        },
      },
    },
  },
})
