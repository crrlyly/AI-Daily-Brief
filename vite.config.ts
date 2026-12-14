import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

/**
 * Give Vite the settings it needs to run or build the frontend.
 *
 * @param options Vite's settings for this run. The mode selects which environment settings to read.
 * @returns The plugin, development server, API forwarding, and build settings.
 */
export default defineConfig(({ mode }) => {
  const { APP_PORT = '3000' } = loadEnv(mode, process.cwd(), 'APP_PORT');

  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': { target: `http://127.0.0.1:${APP_PORT}`, changeOrigin: false },
      },
    },
    build: { outDir: 'dist/client' },
  };
});
