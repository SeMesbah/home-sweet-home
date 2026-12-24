import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { offline } from './config/offline.ts';
import { cloudflareHeadersFile, pathHeaders, securityHeaders } from './config/security-headers.ts';

export default defineConfig(({ mode }) => {
  // `npm run build:public` is what may go online: without the browser proof, in a folder of its own.
  const publicBuild = mode === 'public';
  return {
    plugins: [
      react(),
      {
        name: 'cloudflare-headers',
        apply: 'build' as const,
        generateBundle() {
          this.emitFile({ type: 'asset', fileName: '_headers', source: cloudflareHeadersFile() });
        },
      },
      {
        name: 'path-headers',
        configurePreviewServer(server) {
          server.middlewares.use((request, response, next) => {
            const headers = pathHeaders[request.url?.split('?')[0] ?? ''] ?? {};
            for (const [name, value] of Object.entries(headers)) response.setHeader(name, value);
            next();
          });
        },
      },
      offline({ publicBuild }),
    ],
    worker: { format: 'es' as const },
    build: {
      assetsInlineLimit: 0,
      outDir: publicBuild ? 'dist-public' : 'dist',
      rolldownOptions: { input: publicBuild ? ['index.html'] : ['index.html', 'spike.html'] },
    },
    server: { port: 5173, strictPort: true },
    preview: { port: 4173, strictPort: true, headers: securityHeaders },
    test: { include: ['src/**/*.test.ts'] },
  };
});
