// electron-vite config. Output layout:
//   out/main/index.js (+ dynamic connector chunks), out/preload/{index,internal-game-preload,jumpscare-overlay-preload}.js,
//   out/renderer/{index,jumpscare-overlay}.html. Internal @hms/* packages and zod were bundled, other deps external.
import { resolve } from 'node:path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'

const bundled = [
  '@hms/api-contract', '@hms/banner-marquee', '@hms/domain-events', '@hms/feature-flags', '@hms/game-manifest',
  '@hms/i18n', '@hms/lucky', '@hms/mod-engines', '@hms/mute-wheel', '@hms/query-client', '@hms/stream-overlays', 'zod'
]

// Workspace packages ship TypeScript/TSX sources; compile their JSX with the automatic runtime.
const esbuild = { jsx: 'automatic' }

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin({ exclude: bundled })],
    esbuild,
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/main/index.js') } } }
  },
  preload: {
    // Preloads run sandboxed: bundle everything except electron itself.
    esbuild,
    build: {
      rollupOptions: {
        external: ['electron'],
        input: {
          index: resolve(__dirname, 'src/preload/index.js'),
          'internal-game-preload': resolve(__dirname, 'src/preload/internal-game-preload.js'),
          'jumpscare-overlay-preload': resolve(__dirname, 'src/preload/jumpscare-overlay-preload.js')
        }
      }
    }
  },
  renderer: {
    root: resolve(__dirname, 'src/renderer'),
    esbuild,
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'src/renderer/index.html'),
          'jumpscare-overlay': resolve(__dirname, 'src/renderer/jumpscare-overlay.html'),
          'obs-overlay': resolve(__dirname, 'src/renderer/obs-overlay.html')
        }
      }
    }
  }
})
