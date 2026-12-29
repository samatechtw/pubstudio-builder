import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

async function waitUntil(check) {
  for (let i = 0; i < 160; i++) {
    if (check()) {
      return
    }
    await delay(50)
  }
  assert.fail('Timed out waiting for ' + check)
}

test('watch recovers from compilation errors and uploads the latest pending build', async () => {
  const root = await mkdtemp(join(tmpdir(), 'pubstudio-watch-test-'))
  const source = await readFile(
    new URL('../../../examples/vue-embed/Counter.vue', import.meta.url),
    'utf8',
  )
  const component = join(root, 'Counter.vue')
  const stylesheet = join(root, 'color.css')
  const sidecar = join(root, 'Counter.pubstudio.json')
  const importsStyle = source.replace(
    'import { ref }',
    "import './color.css'\nimport { ref }",
  )
  await writeFile(component, importsStyle)
  await writeFile(stylesheet, '.embed-counter { color: red }')
  const requests = []
  let release
  const firstUpload = new Promise((resolve) => {
    release = resolve
  })
  const server = createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) {
      chunks.push(chunk)
    }
    requests.push(Buffer.concat(chunks).toString())
    if (requests.length === 1) {
      await firstUpload
    }
    res.writeHead(requests.length === 2 ? 503 : 200, {
      'Content-Type': 'application/json',
    })
    res.end(JSON.stringify({ versionId: requests.length }))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const api = 'http://127.0.0.1:' + server.address().port
  await mkdir(join(root, '.pubstudio'))
  await writeFile(
    join(root, '.pubstudio', 'test.json'),
    JSON.stringify({ api, siteId: 'test', siteName: 'Watch test', builderUrl: api }),
  )
  const cli = fileURLToPath(new URL('../pubstudio.js', import.meta.url))
  const processWatch = spawn(process.execPath, [cli, 'components', 'watch', component], {
    cwd: root,
    env: { ...process.env, PUBSTUDIO_ENV: 'test', PUBSTUDIO_TOKEN: 'fixture' },
  })
  let diagnostics = ''
  processWatch.stderr.on('data', (chunk) => {
    diagnostics += chunk
  })
  const stopped = once(processWatch, 'exit')
  try {
    await waitUntil(() => requests.length === 1)
    await writeFile(component, '<template><broken></template>')
    await waitUntil(
      () => diagnostics.includes('Counter.vue') || diagnostics.includes('end tag'),
    )
    await writeFile(component, importsStyle)
    await writeFile(stylesheet, '.embed-counter { color: blue }')
    await delay(450)
    await writeFile(stylesheet, '.embed-counter { color: green }')
    await delay(450)
    assert.equal(requests.length, 1)
    release()
    await waitUntil(() => requests.length === 3)
    assert.match(requests[1], /green/)
    await writeFile(stylesheet, '.embed-counter { color: green }\n')
    await delay(500)
    assert.match(requests[2], /green/)
    assert.equal(requests.length, 3)
    await writeFile(sidecar, '{"displayName":"Watched counter"}')
    await waitUntil(() => requests.length === 4)
    assert.match(requests[3], /Watched counter/)
    await writeFile(sidecar, '{"displayName":"Renamed counter"}')
    await waitUntil(() => requests.length === 5)
    assert.match(requests[4], /Renamed counter/)
    await rm(sidecar)
    await waitUntil(() => requests.length === 6)
    assert.match(requests[5], /"displayName":"Counter"/)
  } finally {
    release()
    processWatch.kill('SIGINT')
    await stopped
    server.closeAllConnections()
    server.close()
    await rm(root, { recursive: true, force: true })
  }
})
