import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      include: ['src/calc/**', 'src/sauvegarde.ts'],
      // Tout le code de calcul et de sauvegarde doit être exécuté par au moins un test.
      thresholds: { lines: 100, functions: 100, statements: 100, branches: 95 },
    },
  },
})
