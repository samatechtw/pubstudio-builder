import { BuildOptions, Plugin, PreviewOptions } from 'vite'

// Extra Host headers the preview server accepts (localhost is always allowed), e.g. a
// reverse-proxy hostname. Comma-separated.
const allowedHosts = (process.env.PUBSTUDIO_ALLOWED_HOSTS ?? '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean)

export const appConfigPreview: PreviewOptions = {
  host: '127.0.0.1',
  strictPort: true,
  allowedHosts,
}

// The Vite dev server is never used (see README.md#development). Build, then `vite preview`.
export function refuseDevServer(): Plugin {
  return {
    name: 'pubstudio-refuse-dev-server',
    apply: 'serve',
    configureServer() {
      throw new Error(
        'The Vite dev server is disabled. Build the app and use `vite preview`.',
      )
    },
  }
}

export const assetsInclude = /\.(pdf|jpg|png|webm|mp4|svg)$/

export const appConfigBuild: BuildOptions = { emptyOutDir: true }
