import Vue from '@vitejs/plugin-vue'
import path from 'path'
import { visualizer } from 'rollup-plugin-visualizer'
import { defineConfig, PluginOption } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import {
  appConfigBuild,
  appConfigPreview,
  assetsInclude,
  refuseDevServer,
} from '../../libs/frontend/util-vite-config/src'

const resolve = (p: string): string => path.resolve(__dirname, p)

export default defineConfig({
  assetsInclude,
  resolve: {
    preserveSymlinks: true,
    tsconfigPaths: true,
  },
  build: {
    ...appConfigBuild,
    cssMinify: 'lightningcss',
  },
  preview: appConfigPreview,
  publicDir: resolve('./src/public'),
  optimizeDeps: {
    include: ['@sampullman/fetch-api'],
  },
  plugins: [
    Vue(),
    refuseDevServer(),
    viteSingleFile(),
    visualizer({
      template: 'treemap', // or sunburst
      open: false,
      gzipSize: true,
      brotliSize: true,
      filename: 'analyse.html', // will be saved in project's root
    }) as PluginOption,
  ],
  define: {
    __VUE_OPTIONS_API__: false,
  },
})
