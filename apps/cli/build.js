import { isBuiltin } from 'node:module'
import { watchFile, unwatchFile } from 'node:fs'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { build, normalizePath } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve, dirname, basename } from 'node:path'
import { createHash } from 'node:crypto'
import { manifest } from './manifest.js'

export const componentKey = (file) =>
  basename(file, '.vue')
    .replace(/([a-z\d])([A-Z])/g, '$1-$2')
    .replace(/[^a-z\d]+/gi, '-')
    .toLowerCase()

export async function buildComponent(input, watch, onBundle) {
  const file = resolve(input)
  if (!file.endsWith('.vue')) {
    throw Error('Expected a Vue component (.vue)')
  }
  const sidecar = file.slice(0, -4) + '.pubstudio.json'
  const entry = normalizePath(resolve(dirname(file), '.pubstudio-entry.js'))
  const temp = watch
    ? await mkdtemp(resolve(await realpath(tmpdir()), 'pubstudio-watch-'))
    : undefined
  // Rolldown can miss a sidecar created after startup. Watch its path directly
  // and signal changes through a file that exists for the whole build session.
  const marker = temp && resolve(temp, 'metadata')
  const refresh = () => {
    writeFile(marker, String(Date.now())).catch((error) => console.error(error.message))
  }
  if (watch) {
    await writeFile(marker, '')
    watchFile(sidecar, { interval: 100 }, refresh).unref()
  }
  return build({
    configFile: false,
    define: { __VUE_OPTIONS_API__: false },
    root: dirname(file),
    publicDir: false,
    logLevel: 'error',
    plugins: [
      vue(),
      {
        name: 'pubstudio-component',
        enforce: 'pre',
        resolveId(id, importer, options) {
          if (options.kind === 'dynamic-import') {
            this.error(`Dynamic import ${id} in ${importer} requires code splitting`)
          }
          if (normalizePath(id) === entry) {
            return '\0' + entry
          }
          if (isBuiltin(id) || /^(https?:|\/\/)/.test(id)) {
            this.error('Unsupported external ' + id + ' in ' + importer)
          }
        },
        load(id) {
          if (id === '\0' + entry) {
            return (
              'import component from ' +
              JSON.stringify(normalizePath(file)) +
              ';document.currentScript.pubstudioComponent = component'
            )
          }
        },
        async closeWatcher() {
          unwatchFile(sidecar, refresh)
          if (temp) {
            await rm(temp, { recursive: true, force: true })
          }
        },
        buildStart() {
          if (marker) {
            this.addWatchFile(marker)
          }
        },
        generateBundle: {
          order: 'post',
          async handler(_, output) {
            const metadata = await manifest(file, sidecar)
            const js = output['component.js']?.code
            const css = output['component.css']?.source
            if (
              !js ||
              Object.keys(output).some(
                (k) => !['component.js', 'component.css'].includes(k),
              )
            ) {
              this.error('Expected one JS file and optional CSS')
            }
            const sizes = { js: Buffer.byteLength(js) }
            if (css) {
              sizes.css = Buffer.byteLength(css)
            }
            const bundleManifest = { ...metadata, sizes }
            const json = JSON.stringify(bundleManifest)
            const manifestSize = Buffer.byteLength(json)
            if (manifestSize > 64 * 1024) {
              this.error('Manifest exceeds 64 KiB')
            }
            if (manifestSize + sizes.js + (sizes.css ?? 0) > 2 * 1024 * 1024) {
              this.error('Bundle exceeds 2 MiB')
            }
            const digest = createHash('sha256')
              .update(json)
              .update(js)
              .update(css ?? '')
            await onBundle({ manifest: bundleManifest, js, css }, digest.digest('hex'))
          },
        },
      },
    ],
    build: {
      outDir: temp && resolve(temp, 'dist'),
      write: watch,
      watch: watch ? { buildDelay: 100 } : null,
      lib: {
        entry,
        name: 'PubStudioEmbed',
        formats: ['iife'],
        fileName: () => 'component.js',
        cssFileName: 'component',
      },
      rolldownOptions: {
        external: ['vue'],
        onwarn(warning, warn) {
          if (
            warning.code === 'UNRESOLVED_IMPORT' ||
            warning.code === 'MISSING_GLOBAL_NAME'
          ) {
            throw Error(warning.message)
          }
          warn(warning)
        },
        output: { globals: { vue: 'Vue' } },
      },
    },
  })
}
