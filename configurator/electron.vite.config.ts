import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import { resolve } from 'node:path'

import {
  developmentCspPlugin,
  releaseDefine,
  rendererAlias,
  rendererDefine,
  sharedAlias
} from './electron.vite.shared'

export default defineConfig(({ command }) => ({
  main: {
    resolve: { alias: sharedAlias },
    define: { ...releaseDefine, __PITRIG_APP_NAME__: JSON.stringify('Pitrig') },
    build: {
      lib: {
        entry: resolve('src/main/index.ts')
      },
      rollupOptions: {
        treeshake: {
          moduleSideEffects: 'no-external'
        }
      }
    }
  },
  preload: {
    resolve: { alias: sharedAlias },
    build: {
      lib: {
        entry: resolve('src/preload/index.ts'),
        formats: ['cjs']
      },
      rollupOptions: {
        output: {
          entryFileNames: 'index.cjs'
        }
      }
    }
  },
  renderer: {
    plugins: [developmentCspPlugin(command === 'serve'), react(), tailwindcss()],
    define: rendererDefine,
    resolve: { alias: rendererAlias }
  }
}))
