import { resolve } from 'node:path'
import { build } from 'vite'
import { behaviorModules } from './behavior-modules'

it('keeps editable behavior source in a minified builder bundle', async () => {
  const entry = resolve(
    'libs/frontend/util-builtin/src/lib/behaviors/carousel.behavior.ts',
  )
  const output = await build({
    configFile: false,
    logLevel: 'silent',
    plugins: [behaviorModules()],
    build: { write: false, minify: true, lib: { entry, formats: ['es'] } },
  })
  const [chunk] = output[0].output
  expect(chunk.code).toContain('const root = document.getElementById(component.id)')
  expect(chunk.code).not.toContain('as HTMLElement[]')
})
