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

    // Dev server binding and proxy forwarding relative '/api' requests to radar-backend.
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
