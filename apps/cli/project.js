import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import { homedir } from 'node:os'
import { resolve, dirname } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'

const profile = process.env.PUBSTUDIO_ENV ?? 'default'
if (!/^[a-zA-Z0-9_-]+$/.test(profile)) {
  throw Error('Invalid PUBSTUDIO_ENV')
}
const project = resolve('.pubstudio', profile + '.json')
function credential(api, siteId) {
  const key = createHash('sha256')
    .update(api + '/' + siteId)
    .digest('hex')
  return resolve(
    process.env.XDG_CONFIG_HOME || resolve(homedir(), '.config'),
    'pubstudio',
    key,
  )
}
async function save(path, content) {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 })
  const tmp = path + '.' + randomUUID()
  await writeFile(tmp, content, { mode: 0o600, flag: 'wx' })
  await rename(tmp, path)
}
export async function request(api, path, body, token, signal) {
  const multipart = body instanceof FormData
  const res = await fetch(api + path, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.any([AbortSignal.timeout(120000), ...(signal ? [signal] : [])]),
    headers: {
      ...(!multipart && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: 'Bearer ' + token }),
    },
    body: multipart ? body : JSON.stringify(body),
  })
  if (!res.ok) {
    const error = await res.json().catch(() => null)
    const message = error?.message || res.statusText
    throw Object.assign(Error(res.status + ' ' + message), { status: res.status })
  }
  return res.json()
}
function apiOrigin(origin) {
  const url = new URL(origin)
  if (
    url.protocol !== 'https:' &&
    !(
      url.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    )
  ) {
    throw Error('Use HTTPS or a loopback API')
  }
  return url.origin
}

export async function link(code, origin) {
  const api = apiOrigin(origin)
  const { token, siteId, siteName, builderUrl } = await request(
    api,
    '/api/vue-components/link',
    { code },
  ).catch((error) => {
    if (error.status === 403) {
      throw Error(
        '403 Invalid or expired code. Generate a new link command in Vue components.',
      )
    }
    throw error
  })
  await save(credential(api, siteId), token)
  await save(project, JSON.stringify({ api, siteId, siteName, builderUrl }, null, 2))
  console.log('Linked ' + siteName + ' (' + api + ')')
}
export async function destination() {
  let site
  try {
    site = JSON.parse(await readFile(project, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw Error('Run pubstudio link for environment ' + profile)
    }
    throw error
  }
  if (apiOrigin(site.api) !== site.api || !site.siteId) {
    throw Error('Invalid project link in ' + project)
  }
  let token = process.env.PUBSTUDIO_TOKEN
  if (!token) {
    try {
      token = await readFile(credential(site.api, site.siteId), 'utf8')
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error
      }
      throw Error('Missing upload credential. Run pubstudio link or set PUBSTUDIO_TOKEN.')
    }
  }
  return { ...site, token }
}
