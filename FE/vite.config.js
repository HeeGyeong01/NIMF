import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import svgr from 'vite-plugin-svgr';
import path from 'path';
import rollupNodePolyFill from 'rollup-plugin-node-polyfills';

export default defineConfig({
  plugins: [
    react(),
    svgr(),
    // 🔧 Node.js polyfill을 위한 Rollup 플러그인 추가
    rollupNodePolyFill()
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      stream: 'stream-browserify',
      buffer: 'buffer',
      process: 'process/browser',
      util: 'util',
      events: 'events',
      crypto: 'crypto-browserify',
      assert: 'assert',
    },
  },
  define: {
    global: 'globalThis',
  },
  optimizeDeps: {
    include: ['socket.io-client', 'simple-peer'],
    esbuildOptions: {
      define: {
        global: 'globalThis',
      },
      plugins: [],
    },
  },
  build: {
    rollupOptions: {
      plugins: [
        // 👇 빌드 시에도 Node.js polyfill 적용
        rollupNodePolyFill()
      ],
    },
  },
});
