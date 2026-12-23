import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths so the build works from any subpath (e.g. GitHub Pages /Robot-Sim-Haha/).
  base: './',
  // Robot models (the tests also import one inline).
  assetsInclude: ['**/*.glb'],
  server: { port: 5173, host: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as never);
