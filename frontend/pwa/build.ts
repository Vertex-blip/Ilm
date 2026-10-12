import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

export function appShellPlugin(): Plugin {
  let root = '';
  return {
    name: 'ilm-public-app-shell',
    apply: 'build',
    enforce: 'post',
    configResolved(config) { root = config.root; },
    async generateBundle(_options, bundle) {
      const html = bundle['index.html'];
      // The Node test bundle has no browser entry document or service worker.
      if (!html || html.type !== 'asset') return;
      const assets = Object.keys(bundle).filter((path) => path.startsWith('assets/') && !path.endsWith('.map')).sort();
      const publicFiles = ['ilm-logo.png', 'ilm-emblem.png', 'ilm-icon.png', 'icons.svg', 'favicon.png', 'favicon.svg', 'apple-touch-icon.png'];
      const template = await readFile(resolve(root, 'pwa/sw.js'), 'utf8');
      const version = createHash('sha256').update(template).update(html.source);
      for (const path of assets) {
        const file = bundle[path];
        version.update(path).update(file.type === 'chunk' ? file.code : file.source);
      }
      const publicContents = await Promise.all(publicFiles.map((path) => readFile(resolve(root, 'public', path))));
      for (const content of publicContents) version.update(content);
      const urls = ['/index.html', ...assets.map((path) => `/${path}`), ...publicFiles.map((path) => `/${path}`)];
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template.replace('__BUILD_VERSION__', version.digest('hex').slice(0, 16))
          .replace('__PRECACHE_URLS__', JSON.stringify(urls)),
      });
    },
  };
}
