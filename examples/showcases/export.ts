import { copyFile, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { generateSite } from '../../apps/ssg/src/index'
import { carouselShowcase } from './carousel'

const out = join(process.argv[2] ?? 'dist', 'showcases')
const site = carouselShowcase()
await mkdir(out, { recursive: true })
await writeFile(join(out, 'carousel.json'), JSON.stringify(site, null, 2))

// Hydration resolves the page from the URL of the static file.
const route = '/showcases/carousel.html'
const page = site.pages[site.defaults.homePage]
const result = await generateSite(
  {
    ...site,
    defaults: { ...site.defaults, homePage: route },
    pages: { [route]: { ...page, route } },
    pageOrder: [route],
  },
  { runtimeSrc: '/showcases/site.js' },
)
await writeFile(join(out, 'carousel.html'), result.pages[0].body)
await copyFile('dist/apps/web-site-hydrate/site.js', join(out, 'site.js'))
console.log('Generated', out + '/carousel.html', 'and', out + '/carousel.json')
