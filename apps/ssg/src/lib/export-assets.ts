import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { IStaticPage } from './ssg-types'

// Only the local CLI fetches uploads. Site content sent to the SSG service must
// never cause outbound requests. Match the site-id/asset-id paths from urlFromAsset.
const uploads =
  /https:\/\/(?:site-assets\.pubstudioassets\.com|pub-[a-f0-9]{32}\.r2\.dev)\/[\w-]+\/[\w-]+(?:\.[a-zA-Z0-9]+)?/g

export const exportAssets = async (pages: IStaticPage[], out: string) => {
  const files = new Map<string, string>()
  const dir = path.join(out, '_ps', 'uploads')
  for (const page of pages) {
    for (const [url] of page.body.matchAll(uploads)) {
      if (files.has(url)) {
        continue
      }
      const response = await fetch(url, {
        redirect: 'error',
        signal: AbortSignal.timeout(30000),
      })
      if (!response.ok) {
        throw new Error(`Failed to export ${url} (HTTP ${response.status})`)
      }
      const name = createHash('sha256').update(url).digest('hex') + path.extname(url)
      await mkdir(dir, { recursive: true })
      await writeFile(path.join(dir, name), new Uint8Array(await response.arrayBuffer()))
      files.set(url, '/_ps/uploads/' + name)
    }
    page.body = page.body.replace(uploads, (url) => files.get(url)!)
  }
}
