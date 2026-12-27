import { isYouTubeId } from '@pubstudio/frontend/util-render'

export const parseYouTubeId = (value: unknown): string | undefined => {
  if (typeof value !== 'string') {
    return
  }
  const match = /^https?:\/\/([a-z.-]+)(\/[^?#\s\\]*)(?:\?([^#\s]*))?(?:#\S*)?$/i.exec(
    value.trim(),
  )
  if (!match) {
    return
  }
  const [, host, pathname, query] = match
  const hostname = host.toLowerCase()
  let id: string | undefined
  if (hostname === 'youtu.be') {
    id = pathname.match(/^\/([^/]+)\/?$/)?.[1]
  } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(hostname)) {
    if (pathname === '/watch') {
      const ids = new URLSearchParams(query).getAll('v')
      if (ids.length === 1) {
        id = ids[0]
      }
    } else {
      id = pathname.match(/^\/(?:shorts|embed)\/([^/]+)\/?$/)?.[1]
    }
  } else if (['youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(hostname)) {
    id = pathname.match(/^\/embed\/([^/]+)\/?$/)?.[1]
  }
  return isYouTubeId(id) ? id : undefined
}
