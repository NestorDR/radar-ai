# Initial Configuration — `radar-frontend`

Post-scaffold configuration applied after running `create-radar-frontend.cmd` and before initializing `shadcn/ui` with Base UI.

## Tasks

- **1. Enable Tailwind CSS v4 in `src/index.css`**
  - Replace the default Vite starter stylesheet with `@import "tailwindcss";` (LF).

- **2. Configure `tsconfig*.json`**
  - [`tsconfig.json`](../../tsconfig.json): add 
    - comment to line 1: `// Root TypeScript configuration referencing the app and Node configs.` 
    - `compilerOptions.paths` mapping `"@/*": ["./src/*"]`.
  - [`tsconfig.app.json`](../../tsconfig.app.json): add
    - comment to line 1: `// TypeScript rules for src/ (browser runtime: browser tab window, HTML document DOM APIs, and JSX)`.
    - `"@/*": ["./src/*"]` inside `compilerOptions.paths` (it already exists, but add if not there).
  - [`tsconfig.node.json`](../../tsconfig.node.json): add 
    - comment to line 1: `// TypeScript rules for Node.js tooling files such as vite.config.ts (code running in Node.js: knows node:path and process, but not document/DOM).`

- **3. Configure [vite.config.ts](../../vite.config.ts)**
```typescript
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Map Vite's default modes to .env.dev / .env.prod (Node.js only; never exposed to the browser).
  const envMode = mode === 'development' ? 'dev' : mode === 'production' ? 'prod' : mode
  const env = loadEnv(envMode, import.meta.dirname, '')
  const host = env.RADAR_FRONTEND_HOST || 'localhost'
  const port = Number(env.RADAR_FRONTEND_PORT || 5173)
  const backendHost = env.RADAR_BACKEND_HOST || 'localhost'
  const backendPort = Number(env.RADAR_BACKEND_PORT || 8000)

  return {
    // Vite build and dev pipeline plugins (React Fast Refresh + Tailwind CSS v4).
    plugins: [react(), tailwindcss()],

    // Path resolution rules so '@/' maps to 'src/' during dev and production builds.
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },

    // Dev server binding and proxy forwarding relative '/api' requests to the backend.
    server: {
      host,
      port,
      proxy: {
        '/api': {
          target: `http://${backendHost}:${backendPort}`,
          changeOrigin: true,
        },
      },
    },

    // Preview server binding using the same RADAR_FRONTEND_HOST and RADAR_FRONTEND_PORT values.
    preview: {
      host,
      port,
    },
  }
})
```

- **4. Add standalone `typecheck` script in `package.json`**
  - Add `"typecheck": "tsc -b --noEmit"` under `scripts` alongside `dev`, `build`, `lint` (`oxlint`), and `preview`.

## Next

- Initialize `shadcn/ui` with Base UI (`pnpm --dir radar-frontend dlx shadcn@latest init --base base --yes`) and run smoke checks (`typecheck`, `lint`, `build`, `dev`).
