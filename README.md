<h2 align='center'>PubStudio Builder</h2>

<p align='center'>Page editor, renderer, and backend that powers https://pubstud.io</p>

<p align='center'>
<a href='https://www.npmjs.com/package/@samatech/pubstudio-editor'>
  <img src='https://img.shields.io/npm/v/@samatech/pubstudio-editor?color=222&style=flat-square'>
</a>
</p>

<br>

## Apps

- [pubstudio CLI](apps/cli) - Link a local project and push or watch Vue components.

- [site-api](backend/site-api) - Basic REST API for persisting site data. Supports multiple sites, versioning, automated backups, and usage tracking.
- [web-site](apps/web-site) - Barebones app that retrieves site data from a source (e.g. the `site-api` backend) and renders it. Built as a single HTML file served by `site-api`.
- [builder-demo](https://github.com/samatechtw/pubstudio-builder-demo) - Vue app that demonstrates editor functionality. It can be used as a basic standalone site builder, but the main purpose is to provide a usage example for `@pubstudio/editor`.

## Documentation

- [Technical Notes](docs/tech-notes.md)
  - Technical design and terminology of the web builder and renderer
- [Site Data Format](docs/site-data-format.md)
- [Events, Inputs, and Behaviors](docs/events-inputs-behaviors.md)
- [Site Versioning](docs/versioning.md)
- [Renderer Specification](docs/renderer.md)
- [Text Editing](docs/text-editing.md)
- [Object Storage](docs/object-storage.md)
- [Site Api](site-api/Readme.md)

## Run in Docker

These instructions result in the backend running on port `3100`, and the demo frontend on port `8080`. Only the backend is necessary for serving sites. docker-compose can be used to bring up the services together, but we don't provide that here.

### Site API backend

> :warning: If you plan to expose the Site API to the public, replace `SITE_ADMIN_PUBLIC_KEY` with one generated following instructions in the `site-api` Readme

```bash
docker run -p 3100:3100 \
  -e EXEC_ENV='dev' \
  -e PLATFORM_WEB_URL='http://127.0.0.1:3000' \
  -e DATABASE_URL='sqlite:site-api/db/metadata/sites_metadata.db' \
  -e SITE_API_HOST='0.0.0.0' \
  -e SITE_API_PORT='3100' \
  -e S3_URL='https://da7c8f85bc450afcae564b1d7ae16d4e.r2.cloudflarestorage.com' \
  -e S3_ACCESS_KEY_ID='866e86eed58870d56aa4312f894a73cc' \
  -e S3_SECRET_ACCESS_KEY='dev' \
  -e MAX_BACKUPS='10' \
  -e SITE_ADMIN_PUBLIC_KEY='LS0tLS1CRUdJTiBQVUJMSUMgS0VZLS0tLS0KTUlJQ0lqQU5CZ2txaGtpRzl3MEJBUUVGQUFPQ0FnOEFNSUlDQ2dLQ0FnRUF6Mis4bklTVmpubmFqNXlCVkRObgo4amhRVVFOeUlLYTUyUEIraG5DSWVCYVFaaHJVVkRWRXJESWU0MEx5ekF1WmRwaWNUY0RUSTRwTjE5RFZtQjcyClNpMXlDYldpTHp5azduUkMrVlVUNllvbXE1YWlCRG8rMDZ2dUVpbmZmTmhlODMwY0RCRGd1OC9XcWliTi92M2kKeDdiNkhkWGczSHNNSFRHRjVFM3dEU005ZTdzTzVJWCt0eTFsV3lRb1EydmZ6SDRxbkZJVmM2Z3lCRkE1Wmk0cwptSnQ2bkFsTnZrVHNYYzdhb3ZRYlArY1VrM2dmWFgyZjU2U0RrVDBMM3VLUDdiTDNaWERiRGNzTm5zbGxwR1F5Cms4Q3JwK0ZLZzgzUjV2bzg0Z3hFVCtROVA3amtEVS9XZUFPZmxNZm1idnc4aUNrRFQ0TnI3RGM2d2FWanZ2V3AKYUJsOEFzaEhHbURjZURLZ2NPRFk4WWVGREZGMENzbEtSTWFya20velU0ZjZrQ0Vza3hNRy9ZUE9ucXpoL1B6bAphUlJHekpDakFWZDU1ejJYdHZWUTROUnB3eGtLMk1NQlNYS1BuQ3Fnd3JsUWlPazBYeVhjVHhKcmZBc2hldDV0Cm9selZKdklkU3RieG02dUlBUmI4cUlVZG1HVVRLdEVaV3BTUzdBVitneUVZQ1pJVER2amNlZUs5bmFjaTF3Y04KM1hvV3RzZDZPMzJxc1BRcjc0dzU2R2xvbC96OFVhZjM5Z2hNUjFiajdYa0FST0E0NzNyWlcwMVJQcFdrQjZ4KwpTeUFqRms1YTc2aCtsRjlKWVhOR3p3TFk5dytlVUZNRjB5MEVOOGNWNFhVOXRod1ZweU1EZHpwVjlxeVJ2SC9SClN2dURKVFBzbUF4WnBNUSs5cFJId3FjQ0F3RUFBUT09Ci0tLS0tRU5EIFBVQkxJQyBLRVktLS0tLQ==' \
  ghcr.io/samatechtw/pubstudio-builder/stg/site-api
```

### Builder demo frontend

```bash
docker run -p 8080:80 -e VITE_API_HOST='host.docker.internal:3100' ghcr.io/samatechtw/pubstudio-builder-demo/stg/builder-demo
```

## Development

- [Contribution Guidelines](docs/contribution.md)
- [Commit Message](docs/commit-format.md)

Apps live in `apps/` and libraries in `libs/<scope>/<type>-<name>/`. Import libraries through
the public entry points in `tsconfig.base.json`.

The Site API and backend libraries are a Cargo workspace in the `backend/` folder.

### Carousel showcase

- `pnpm showcase:carousel` builds ten [examples](examples/showcases/carousel.ts) from the
  current builtin. Serve `dist/showcases` at `/showcases/` and open `/showcases/carousel.html`.
- With the platform dev server running, use `pnpm showcase:carousel ../dist/dev-server/web`
  to write the files directly into its web root. Rerun after changes or a clean build.
- To edit the examples, use **File → Import** in a blank project and select the generated
  `showcases/carousel.json`. Import replaces the open project.
- The dots use a custom behavior and styles in the example site.

### Frontend checks

- `pnpm lint` runs Oxlint. Use `pnpm exec oxlint <path>` for one directory.
- `pnpm check:boundaries` checks imports between scopes and library types in CI.
- `pnpm test` runs unit tests. Pass a path to filter them. Use `pnpm test:api` for API tests.
- `pnpm format:check` checks formatting. Use `pnpm format` to apply Oxfmt.
- `pnpm typecheck` runs TypeScript.

### No Vite dev server

The Vite dev server (`vite`, `vite dev`) is never used, even locally: it serves
workspace source files over HTTP and has a history of file-read vulnerabilities. Build the
app and serve the output with `vite preview` (`pnpm preview:web-site`) instead.

- App Vite configs include `refuseDevServer()`, so `vite` exits with an error instead of
  starting.
- The preview server binds `127.0.0.1` and only accepts `localhost` Host headers. Expose it
  through a reverse proxy and list the proxy hostname in `PUBSTUDIO_ALLOWED_HOSTS`
  (comma-separated); never bind `0.0.0.0` or set `allowedHosts: true`.
- `VITE_*` variables are baked in at build time, so changing one needs a rebuild.
