import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { exportAssets } from './lib/export-assets'
import { generateSite } from './lib/generate-site'
import { ISsgSiteInput } from './lib/ssg-types'

// CLI for static site exports:
//   npx esno --tsconfig apps/ssg/tsconfig.json apps/ssg/src/cli.ts \
//     --site site.json --out dist/ssg-out [--base-url https://example.com] \
//     [--runtime /_ps/site.js] [--no-js] [--force]

interface ICliArgs {
  site: string
  out: string
  baseUrl?: string
  runtime?: string
  noJs: boolean
  force: boolean
}

const parseArgs = (argv: string[]): ICliArgs => {
  const args: Partial<ICliArgs> = { noJs: false, force: false }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--site') {
      args.site = argv[(i += 1)]
    } else if (arg === '--out') {
      args.out = argv[(i += 1)]
    } else if (arg === '--base-url') {
      args.baseUrl = argv[(i += 1)]
    } else if (arg === '--runtime') {
      args.runtime = argv[(i += 1)]
    } else if (arg === '--no-js') {
      args.noJs = true
    } else if (arg === '--force') {
      args.force = true
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }
  if (!args.site || !args.out) {
    throw new Error('Usage: cli.ts --site <site.json> --out <dir> [--base-url <url>]')
  }
  return args as ICliArgs
}

const routeToFile = (route: string): string => {
  if (!route.startsWith('/') || route.split('/').includes('..') || route.includes('\\')) {
    throw new Error('Invalid export route: ' + route)
  }
  if (route === '/') {
    return 'index.html'
  } else if (route === '/not-found') {
    return '404.html'
  } else if (route === '/sitemap.xml' || route === '/robots.txt') {
    return route.slice(1)
  }
  return path.join(route.replace(/^\//, ''), 'index.html')
}

const main = async () => {
  const args = parseArgs(process.argv.slice(2))
  const input = JSON.parse(await readFile(args.site, 'utf8')) as ISsgSiteInput
  const apiUrl = process.env.VITE_SITE_API_URL?.trim()
  const result = await generateSite(input, {
    siteApiUrl: apiUrl ? new URL(apiUrl).origin : '',
    baseUrl: args.baseUrl,
    noJs: args.noJs,
    force: args.force,
    runtimeSrc: args.runtime,
  })
  if (!args.noJs && !args.runtime) {
    await mkdir(path.join(args.out, '_ps'), { recursive: true })
    await copyFile(
      'dist/apps/web-site-hydrate/site.js',
      path.join(args.out, '_ps/site.js'),
    )
  }
  await exportAssets(result.pages, args.out)
  for (const page of result.pages) {
    const root = page.language
      ? path.join(args.out, '_ps', 'languages', page.language)
      : args.out
    const file = path.join(root, routeToFile(page.route))
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, page.body)
    console.log(`${page.route} -> ${file} (${page.body.length} bytes)`)
  }
  for (const warning of result.warnings) {
    console.warn(`WARNING: ${warning}`)
  }
  if (result.blockers.length) {
    console.log(
      `Interactive features (noJs blockers):\n  ${result.blockers.join('\n  ')}`,
    )
  }
  console.log(
    `Generated ${result.pages.length} files (noJs=${result.noJs}) with ${result.generator}`,
  )
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
