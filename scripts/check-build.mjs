import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const base = '/lema-atlas/';
const allowedExtensions = new Set(['.css', '.js', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.woff', '.woff2', '.ttf']);
const assets = readdirSync(join(dist, 'assets'), { withFileTypes: true });
for (const entry of readdirSync(dist, { withFileTypes: true })) {
  if (entry.name === 'index.html' && entry.isFile()) continue;
  if (entry.name !== 'assets' || !entry.isDirectory()) throw new Error(`网站产物包含非预期路径 ${entry.name}`);
}
for (const entry of assets) {
  if (!entry.isFile() || !allowedExtensions.has(extname(entry.name))) throw new Error(`网站产物包含非预期资源 ${entry.name}`);
}
const references = [...html.matchAll(/\b(?:src|href)="([^"]+)"/gu)].map(match => match[1]);
if (!references.some(url => url.endsWith('.js')) || !references.some(url => url.endsWith('.css'))) throw new Error('首页缺少 JS 或 CSS');
for (const url of references) {
  if (!url.startsWith(`${base}assets/`) || !existsSync(join(dist, 'assets', basename(url)))) throw new Error(`首页资源路径无效 ${url}`);
}
console.log(`公开构建检查通过，${assets.length} 个静态资源位于 ${base}assets/`);
