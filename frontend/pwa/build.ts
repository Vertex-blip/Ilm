import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

interface ShellFile {
  type: string;
  imports?: string[];
  viteMetadata?: { importedCss: Set<string> };
}

/** Follow only initial HTML resources and their static imports, leaving lazy screens on demand. */
export function selectShellAssets(html: string, bundle: Record<string, ShellFile>): string[] {
  const selected = new Set<string>();
  const visit = (path: string) => {
    if (selected.has(path)) return;
    const file = bundle[path];
    if (!file) throw new Error(`Missing application shell asset: ${path}`);
    selected.add(path);
    if (file.type === 'chunk') {
      for (const dependency of file.imports ?? []) visit(dependency);
      for (const css of file.viteMetadata?.importedCss ?? []) visit(css);
    }
  };
  for (const [tag] of html.matchAll(/<(?:script|link)\b[^>]*>/g)) {
    if (!tag.startsWith('<script') && !/\brel=["'](?:stylesheet|modulepreload)["']/.test(tag)) continue;
    const path = tag.match(/\b(?:src|href)=["']\/?(assets\/[^"']+)["']/)?.[1];
    if (path) visit(path);
  }
  if (!selected.size) throw new Error('Application shell has no entry assets');
  return [...selected].sort();
}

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
      const shellAssets = selectShellAssets(String(html.source), bundle);
      const template = await readFile(resolve(root, 'pwa/sw.js'), 'utf8');
      const version = createHash('sha256').update(template).update(html.source);
      for (const path of assets) {
        const file = bundle[path];
        version.update(path).update(file.type === 'chunk' ? file.code : file.source);
      }
      const publicContents = await Promise.all(publicFiles.map((path) => readFile(resolve(root, 'public', path))));
      for (const content of publicContents) version.update(content);
      const buildVersion = version.digest('hex').slice(0, 16);
      // Reject a shell fetched across a release boundary instead of caching HTML from another build.
      html.source = String(html.source).replace('<head>', `<head>\n    <meta name="ilm-build" content="${buildVersion}">`);
      const urls = ['/index.html', ...shellAssets.map((path) => `/${path}`), '/ilm-logo.png', '/icons.svg'];
      const publicUrls = ['/index.html', ...assets.map((path) => `/${path}`), ...publicFiles.map((path) => `/${path}`)];
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template.replace('__BUILD_VERSION__', buildVersion)
          .replace('__PRECACHE_URLS__', JSON.stringify(urls))
          .replace('__PUBLIC_URLS__', JSON.stringify(publicUrls)),
      });
    },
  };
}
