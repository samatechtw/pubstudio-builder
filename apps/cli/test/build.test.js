import test from 'node:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { buildComponent } from '../build.js'

test('Counter compiles with its default label, scoped CSS and external Vue', async () => {
  const path = fileURLToPath(
    new URL('../../../examples/vue-embed/Counter.vue', import.meta.url),
  )
  const compile = async () => {
    let result
    await buildComponent(path, false, (bundle, digest) => {
      result = { ...bundle, digest }
    })
    return result
  }
  const bundle = await compile()
  assert.deepEqual(bundle.manifest.props.label, {
    type: 'string',
    default: 'Count',
    required: false,
  })
  assert.deepEqual(bundle.manifest.sizes, {
    js: Buffer.byteLength(bundle.js),
    css: Buffer.byteLength(bundle.css),
  })
  assert.match(bundle.css, /\.embed-counter\[data-v-/)
  assert.match(bundle.js, /document\.currentScript\.pubstudioComponent/)
  assert.match(bundle.js, /\(Vue\)/)
  assert.equal((await compile()).digest, bundle.digest)
})

test('typed defaults, explicit metadata, and build diagnostics', async (t) => {
  const project = await mkdtemp(join(tmpdir(), 'pubstudio-props-'))
  t.after(() => rm(project, { recursive: true, force: true }))
  const file = join(project, 'Badge.vue')
  const write = (code) =>
    writeFile(
      file,
      '<script setup lang="ts">' + code + '</script><template><span /></template>',
    )
  const compile = async () => {
    let props
    await buildComponent(file, false, (bundle) => {
      props = bundle.manifest.props
    })
    return props
  }
  await write('const { size = -2 } = defineProps<{ size?: number; active: boolean }>()')
  await writeFile(
    join(project, 'Badge.pubstudio.json'),
    '{"props":{"size":{"label":"Size"}}}',
  )
  const props = await compile()
  assert.deepEqual(props.size, {
    type: 'number',
    required: false,
    default: -2,
    label: 'Size',
  })
  assert.equal(props.active.required, true)
  await write('withDefaults(defineProps<{ size?: number }>(), { size: "large" })')
  await assert.rejects(compile(), /specify a default for size/)
  await write('defineProps<{ onClick: string }>()')
  await assert.rejects(compile(), /reserved prop name onClick/)
  await write('defineProps<{ unknown: { nested: string } }>()')
  await assert.rejects(compile(), /describe prop unknown/)
  await write('defineProps({ size: { type: Number, default: () => 42 } })')
  await assert.rejects(compile(), /specify a default for size/)
  await writeFile(
    join(project, 'Badge.pubstudio.json'),
    '{"props":{"size":{"default":0}}}',
  )
  assert.deepEqual((await compile()).size, {
    type: 'number',
    required: false,
    default: 0,
  })
  await write('defineProps({ size: Number })')
  await writeFile(
    join(project, 'Badge.pubstudio.json'),
    '{"props":{"size":{"required":"yes"}}}',
  )
  await assert.rejects(compile(), /invalid metadata for size/)
  await write("import fs from 'node:fs'; console.log(fs)")
  await assert.rejects(compile(), /Unsupported external node:fs.*Badge.vue/)
  await write("const load = () => import('./Other.vue')")
  await assert.rejects(compile(), /Dynamic import.*Other.vue.*Badge.vue/)
})
