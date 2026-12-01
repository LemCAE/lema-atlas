import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { loadAtlas } from './scripts/content.mjs';

const atlasPath = '\0virtual:atlas';

export default defineConfig(({ command, mode }) => {
  const local = command === 'serve' && mode === 'local-atlas';
  if (command === 'build' && mode === 'local-atlas') throw new Error('私人工作区仅可在本机开发服务器打开。');
  return {
    base: '/lema-atlas/',
    publicDir: false,
    build: { assetsInlineLimit: 0 },
    server: {
      host: '127.0.0.1',
      fs: { deny: ['.env*', '*.{crt,pem,key,p12,pfx,token}', '**/.git/**', '**/.cache/**', '**/materials/**', '**/sources/private/**', '**/content/private/**'] },
    },
    plugins: [vue(), {
      name: 'lematlas-content',
      resolveId(id) { if (id === 'virtual:atlas') return atlasPath; },
      load(id) {
        if (id === atlasPath) return `export const local = ${local}; export const notes = ${JSON.stringify(loadAtlas(local ? 'local' : 'public'))};`;
      },
      configureServer(server) {
        const path = fileURLToPath(new URL('./content/', import.meta.url));
        server.watcher.add(path);
        server.watcher.on('all', (event, filename) => {
          if (!['add', 'change', 'unlink'].includes(event) || !filename.endsWith('.md')) return;
          const candidate = filename.replaceAll('\\', '/');
          if (!candidate.startsWith(path.replaceAll('\\', '/'))) return;
          if (!local && !candidate.includes('/content/public/')) return;
          const module = server.moduleGraph.getModuleById(atlasPath);
          if (module) server.moduleGraph.invalidateModule(module);
          server.ws.send({ type: 'full-reload' });
        });
      },
    }],
  };
});
