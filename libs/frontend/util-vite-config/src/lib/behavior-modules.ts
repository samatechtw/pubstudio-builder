import { Plugin, runnerImport } from 'vite'

/** Capture the editable behavior source before the browser bundle is minified. */
export function behaviorModules(): Plugin {
  return {
    name: 'pubstudio-behavior-modules',
    enforce: 'pre',
    async load(id) {
      if (!/\/util-builtin\/src\/lib\/behaviors\/[^/]+\.behavior\.ts$/.test(id)) {
        return
      }
      const { module, dependencies } = await runnerImport<{ default: string }>(id)
      for (const file of dependencies) {
        this.addWatchFile(file)
      }
      if (typeof module.default !== 'string') {
        this.error('Expected behavior code from ' + id)
      }
      return `export default ${JSON.stringify(module.default)}`
    },
  }
}
