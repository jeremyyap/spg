import { bindings, defineConfig, exports } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'spg',
    compatibilityDate: '2026-12-01',
    entrypoint: 'worker/index.ts',
    assets: { runWorkerFirst: ['/api/*'] },
    env: {
      // Connections from one network, which can be a whole party, or many homes that share an address.
      CONNECTIONS: bindings.rateLimit({ namespace: '1', simple: { limit: 300, period: 60 } }),
    },
    // The free plan only allows SQLite storage. Rooms only store which TV they are waiting for.
    exports: { Room: exports.durableObject({ storage: 'sqlite' }) },
  },
})
