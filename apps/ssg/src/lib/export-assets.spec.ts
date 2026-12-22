import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { vi } from 'vitest'
import { exportAssets } from './export-assets'

it('copies each upload once across HTML, CSS and hydration data', async () => {
  const out = await mkdtemp(path.join(tmpdir(), 'pubstudio-'))
  const url = 'https://site-assets.pubstudioassets.com/site-id/asset-id.webp'
  const pages = ['/', '/about'].map((route) => ({
    route,
    contentType: 'text/html',
    body: `<img src="${url}">url(${url}){"src":"${url}"}`,
  }))
  const fetch = vi.fn(async () => new Response('image'))
  vi.stubGlobal('fetch', fetch)
  try {
    await exportAssets(pages, out)
    expect(fetch).toHaveBeenCalledTimes(1)
    const file = pages[0].body.split('"')[1]
    expect(await readFile(path.join(out, file), 'utf8')).toBe('image')
    expect(pages[1].body).toBe(`<img src="${file}">url(${file}){"src":"${file}"}`)
  } finally {
    vi.unstubAllGlobals()
    await rm(out, { recursive: true, force: true })
  }
})
