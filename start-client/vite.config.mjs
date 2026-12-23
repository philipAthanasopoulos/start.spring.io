import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const local = path => fileURLToPath(new URL(path, import.meta.url))

// Serves the files in dev/ at the API's paths. To use them, start with
// REACT_APP_API_URL= REACT_APP_METADATA_URL=/metadata/client
const mockApi = () => ({
  name: 'mock-api',
  configureServer({ middlewares }) {
    const serve = (url, file, type) =>
      middlewares.use(url, async (req, res, next) => {
        try {
          const body = await readFile(local(file))
          res.setHeader('Content-Type', type)
          res.end(body)
        } catch (err) {
          next(err)
        }
      })
    serve('/metadata/client', './dev/api.mock.json', 'application/json')
    serve('/starter.zip', './dev/starter.mock.zip', 'application/zip')
  },
})

const googleTag = id => ({
  name: 'google-tag',
  apply: 'build',
  transformIndexHtml: () =>
    id
      ? [
          {
            tag: 'script',
            attrs: {
              defer: true,
              src: `https://www.googletagmanager.com/gtag/js?id=${id}`,
            },
            injectTo: 'body',
          },
          {
            tag: 'script',
            children: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}');`,
            injectTo: 'body',
          },
        ]
      : [],
})

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, local('.'), 'REACT_APP_')

  return {
    plugins: [react(), mockApi(), googleTag(process.env.GOOGLE_TAGMANAGER_ID)],
    publicDir: 'static',
    build: {
      // The Maven build copies this folder into the server's static files.
      outDir: 'public',
      sourcemap: true,
    },
    // The source still reads process.env, because Jest runs it as CommonJS.
    define: Object.fromEntries(
      ['REACT_APP_API_URL', 'REACT_APP_METADATA_URL'].map(key => [
        `process.env.${key}`,
        JSON.stringify(env[key] ?? ''),
      ])
    ),
    resolve: {
      alias: { querystring: 'querystring-es3' },
    },
    // Components are .js files that contain JSX.
    esbuild: { loader: 'jsx', include: /src\/.*\.js$/, exclude: [] },
    optimizeDeps: {
      entries: ['index.html'],
      esbuildOptions: { loader: { '.js': 'jsx' } },
    },
    server: {
      host: true,
      port: 8080,
      watch: { ignored: ['**/target/**', '**/public/**'] },
    },
    preview: { host: true, port: 8080 },
  }
})
