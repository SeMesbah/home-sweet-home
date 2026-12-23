import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { cloudflareHeadersFile, securityHeaders } from './config/security-headers.ts';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'cloudflare-headers',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: '_headers', source: cloudflareHeadersFile() });
      },
    },
  ],
  worker: { format: 'es' },
  build: { assetsInlineLimit: 0, rolldownOptions: { input: ['index.html', 'spike.html'] } },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true, headers: securityHeaders },
  test: { include: ['src/**/*.test.ts'] },
});
