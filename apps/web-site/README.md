# PubStudio Frontend Renderer

This app provides a bare renderer that expects an API source to provide site data.

#### Prerequisites

- Install [PNPM](https://pnpm.io/)

#### Setup

```bash
# Install packages
pnpm i
```

## Run

The Vite dev server is disabled (see the [root README](../../README.md#development)).
Build, then serve the build with the preview server:

```bash
npx nx build web-site
npx nx preview web-site   # serves dist/apps/web-site on 127.0.0.1:8101; rebuild to see changes
```

### Environment

Configuration is provided from the environment, in development mode defaults are read in from `.env.development`
