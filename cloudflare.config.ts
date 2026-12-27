import { defineConfig, exports } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'spg',
    compatibilityDate: '2026-12-01',
    entrypoint: 'worker/index.ts',
    assets: { runWorkerFirst: ['/api/*'] },
    // The free plan only allows SQLite storage. Rooms don't store anything.
    exports: { Room: exports.durableObject({ storage: 'sqlite' }) },
  },
})
