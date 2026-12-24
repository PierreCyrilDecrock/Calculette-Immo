import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      include: ['src/calc/**'],
      // Tout le code de calcul doit être exécuté par au moins un test.
      thresholds: { lines: 100, functions: 100, statements: 100, branches: 95 },
    },
  },
})
