import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? '/RED_Deck/' : '/',
  plugins: [react()],
  resolve: {
    alias: {
      '@rules': '/src/rules',
      '@data': '/src/data',
      '@db': '/src/db',
      '@ui': '/src/ui',
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: true,
  },
}));
