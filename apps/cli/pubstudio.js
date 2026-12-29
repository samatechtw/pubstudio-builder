#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import { link, destination, request } from './project.js'

function bundleForm({ js, css, manifest }) {
  const form = new FormData()
  form.append('js', new Blob([js], { type: 'text/javascript' }), 'component.js')
  if (css) {
    form.append('css', new Blob([css], { type: 'text/css' }), 'component.css')
  }
  const metadata = new Blob([JSON.stringify(manifest)], { type: 'application/json' })
  form.append('manifest', metadata, 'manifest.json')
  return form
}

async function main() {
  const {
    values,
    positionals: [command, action, file, ...extra],
  } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      api: { type: 'string' },
      key: { type: 'string' },
    },
  })
  if (values.help || !command) {
    console.log(`pubstudio link <pairing-code> --api <platform-origin>
pubstudio components push|watch <file.vue> [--key <key>]

PUBSTUDIO_ENV selects a project link. PUBSTUDIO_TOKEN overrides its upload credential.`)
    return
  }
  if (command === 'link' && action && !file && !values.key) {
    return link(
      action,
      values.api ?? process.env.PUBSTUDIO_API ?? 'https://api.pubstud.io',
    )
  }
  if (
    command !== 'components' ||
    !['push', 'watch'].includes(action) ||
    values.api ||
    !file ||
    extra.length
  ) {
    throw Error('Unknown command or arguments. See pubstudio --help')
  }
  const { buildComponent, componentKey } = await import('./build.js')
  const key = values.key ?? componentKey(file)
  if (key === 'constructor' || !/^[a-z][a-z0-9-]{0,63}$/.test(key)) {
    throw Error(
      'Use --key with 1–64 lowercase letters, digits or hyphens. Start with a letter and avoid constructor.',
    )
  }
  const site = await destination()
  await uploadComponent(buildComponent, site, key, file, action === 'watch')
}

async function uploadComponent(buildComponent, site, key, file, watch) {
  const controller = new AbortController()
  let watcher, pending, running, last, retry
  async function drain() {
    while (pending && !controller.signal.aborted) {
      const { bundle, digest } = pending
      pending = undefined
      if (digest === last) {
        continue
      }
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const result = await request(
            site.api,
            '/api/sites/' + site.siteId + '/vue-components/' + key + '/versions',
            bundleForm(bundle),
            site.token,
            controller.signal,
          )
          last = digest
          console.log(
            `Pushed ${key} v${result.versionId} to ${site.siteName}\n${site.builderUrl}`,
          )
          break
        } catch (error) {
          if (controller.signal.aborted) {
            return
          }
          if ([401, 403].includes(error.status)) {
            error.message += ' — link the project again or replace PUBSTUDIO_TOKEN.'
          }
          if (error.message.includes('Asset usage exceeded')) {
            error.message += ' — free storage or increase the site allowance.'
          }
          if (attempt === 3 || (error.status < 500 && error.status !== 429)) {
            if (!watch) {
              throw error
            }
            console.error(error.message)
            break
          }
          if (pending) {
            break
          }
          retry = new AbortController()
          await delay(250 * 2 ** attempt, undefined, { signal: retry.signal }).catch(
            () => {},
          )
          if (pending || controller.signal.aborted) {
            break
          }
        }
      }
    }
  }
  process.once('SIGINT', async () => {
    controller.abort()
    retry?.abort()
    await watcher?.close()
  })
  watcher = await buildComponent(file, watch, (bundle, digest) => {
    pending = { bundle, digest }
    retry?.abort()
    running ??= drain().finally(() => {
      running = undefined
    })
    if (!watch) {
      return running
    }
  })
  if (!watch) {
    return
  }
  if (controller.signal.aborted) {
    return watcher.close()
  }
  watcher.on('event', (event) => {
    if (event.error) {
      console.error(event.error.id ?? file, event.error.message)
    }
    event.result?.close()
  })
}
main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
