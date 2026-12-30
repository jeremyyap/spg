import { defineConfig } from 'vitest/config'

// Kept apart from vite.config.ts, because the unit tests don't need a Worker.
export default defineConfig({ test: { include: ['src/**/*.test.ts', 'worker/**/*.test.ts'] } })
