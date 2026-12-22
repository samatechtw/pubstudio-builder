import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import { Window } from 'happy-dom'

// Load the browser build without Node globals or a module loader.
const window = new Window()
const { document, localStorage, navigator } = window
const browser = createContext({ window, document, localStorage, navigator })
try {
  for (const filename of [
    'node_modules/vue/dist/vue.global.prod.js',
    'node_modules/petite-vue-i18n/dist/petite-vue-i18n.global.prod.js',
    'dist/libs/feature-external/dist/pubstudio-builder.umd.js',
  ]) {
    runInContext(readFileSync(filename, 'utf8'), browser, { filename })
  }
  assert.ok(browser['pubstudio-builder'].SitePreview)
} finally {
  await window.happyDOM.close()
}
