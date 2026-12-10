import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `base: './'` keeps asset paths relative so the build works on GitHub Pages
// (https://<user>.github.io/<repo>/) or any other static host without changes.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: {
      output: {
        // separate, long-cacheable chunks for the libraries
        manualChunks: { react: ['react', 'react-dom', 'react-router-dom'], katex: ['katex'] },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
