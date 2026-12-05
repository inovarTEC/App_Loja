// Gera a pasta "public/" (o que vai para o celular) a partir de "src/" e "config/".
// Rodado pela Netlify a cada deploy (comando: npm run build).
import { readFile, writeFile, mkdir, rm, cp, readdir, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const R = (...p) => path.join(root, ...p);
const out = R('public');
const exists = (p) => access(p).then(() => true, () => false);

await rm(out, { recursive: true, force: true });
await mkdir(R('public', 'icons'), { recursive: true });

// 1. Configuração dos planos para o app (preços e limites públicos)
const cfg = (await import(pathToFileURL(R('config', 'planos.js')).href)).default;
const cfgJs = `const PLANOS_CFG=${JSON.stringify(cfg)};\n`;

// 2. Juntar os scripts na ordem: config, plano, app
const files = (await readdir(R('src', 'js'))).filter((f) => f.endsWith('.js')).sort();
let js = cfgJs + (await Promise.all(files.map((f) => readFile(R('src', 'js', f), 'utf8')))).join('\n;\n');
let css = await readFile(R('src', 'css', 'app.css'), 'utf8');

// 3. Minificar (esbuild). Sem trocar nomes de funções: o HTML usa onclick="nomeDaFuncao()".
let esb = null;
try { esb = await import('esbuild'); } catch { console.warn('AVISO: esbuild não instalado; publicando sem minificar.'); }
if (esb) {
  js = (await esb.transform(js, { minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: false, target: 'es2019', legalComments: 'none' })).code;
  css = (await esb.transform(css, { loader: 'css', minify: true })).code;
}
const hash = createHash('sha256').update(js).update(css).digest('hex').slice(0, 10);
await writeFile(R('public', 'app.min.js'), js);
await writeFile(R('public', 'app.css'), css);

// 4. Leitor de código de barras: usa cópia própria se a biblioteca estiver instalada (funciona offline)
let zx = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
let selfHosted = false;
const zxFile = R('node_modules', '@zxing', 'library', 'umd', 'index.min.js');
if (await exists(zxFile)) { await cp(zxFile, R('public', 'zxing.min.js')); zx = 'zxing.min.js?v=0.21.3'; selfHosted = true; }
else console.warn('AVISO: @zxing/library não instalado; o leitor usará o CDN (precisa de internet).');

// 5. index.html
let html = await readFile(R('src', 'index.html'), 'utf8');
html = html
  .replace(/<!-- build:css -->[\s\S]*?<!-- \/build -->/, `<link rel="stylesheet" href="app.css?v=${hash}">`)
  .replace(/<!-- build:js -->[\s\S]*?<!-- \/build -->/, `<script src="app.min.js?v=${hash}"></script>`)
  .replace(/<script src="https:\/\/cdn\.jsdelivr\.net[^"]*" data-zxing><\/script>/, `<script src="${zx}"></script>`);
await writeFile(R('public', 'index.html'), html);

// 6. Manifesto, ícones e service worker
await cp(R('src', 'static'), out, { recursive: true });
const shell = ['/', '/index.html', `/app.min.js?v=${hash}`, `/app.css?v=${hash}`, '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];
if (selfHosted) shell.push('/zxing.min.js?v=0.21.3');
await writeFile(R('public', 'sw.js'), (await readFile(R('src', 'sw.template.js'), 'utf8'))
  .replace('__HASH__', hash).replace('__SHELL__', JSON.stringify(shell)));

// 7. Cabeçalhos de segurança e cache
const cdn = selfHosted ? '' : ' https://cdn.jsdelivr.net';
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${cdn}`,   // 'unsafe-inline': o app usa onclick="..." no HTML
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "media-src 'self' blob:", "connect-src 'self'", "font-src 'self'",
  "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'",
].join('; ');
await writeFile(R('public', '_headers'), `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains
/index.html
  Cache-Control: no-cache
/sw.js
  Cache-Control: no-cache
/manifest.webmanifest
  Cache-Control: no-cache
/app.min.js
  Cache-Control: public, max-age=31536000, immutable
/app.css
  Cache-Control: public, max-age=31536000, immutable
`);

console.log(`build ok: ${(js.length / 1024).toFixed(0)} KB js, hash ${hash}, minificado: ${!!esb}, zxing próprio: ${selfHosted}`);
