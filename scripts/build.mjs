import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const distRoot = path.join(root, 'dist');

fs.rmSync(distRoot, { recursive: true, force: true });
fs.mkdirSync(path.join(distRoot, 'server'), { recursive: true });
fs.mkdirSync(path.join(distRoot, 'public'), { recursive: true });
fs.mkdirSync(path.join(distRoot, '.openai'), { recursive: true });

const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const readB64 = rel => fs.readFileSync(path.join(root, rel)).toString('base64');

const stripLocalImportsAndExports = code =>
  code
    .replace(/^import[\s\S]*?from\s+['"]\.\/[^'"]+['"];\r?\n?/gm, '')
    .replace(/^export\s+(?=(const|let|var|function|async\s+function)\b)/gm, '');

const modules = ['worker/config.js', 'worker/views.js', 'worker/team.js', 'worker/index.js'];
const css = read('worker/styles.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();

let bundle = modules.map(file => stripLocalImportsAndExports(read(file)).trim()).join('\n\n') + '\n';

bundle = bundle
  .replace("'__STYLES_CSS__'", () => JSON.stringify(css))
  .replace('__HERO_WEBP_BASE64__', () => readB64('worker/hero.webp'))
  .replace('__LOGO_JPG_BASE64__', () => readB64('worker/logo.jpg'))
  .replace('__PIX_UNIT_BASE64__', () => readB64('worker/pix-unit.jpg'))
  .replace("'__PIX_TOTALS_JSON__'", () => read('worker/pix-totals.json').trim());

fs.writeFileSync(path.join(distRoot, 'server/index.js'), bundle, 'utf8');
fs.writeFileSync(path.join(distRoot, 'public/robots.txt'), 'User-agent: *\nAllow: /\n', 'utf8');
fs.copyFileSync(path.join(root, '.openai/hosting.json'), path.join(distRoot, '.openai/hosting.json'));

console.log(`Built ${distRoot}`);
