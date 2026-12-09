// Render banera AI przez lokalny serwer HTTP (obsługuje ES modules / Three.js WebGL)
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const require = createRequire(process.env.HOME + '/dev/wlasne/akademia-ai-platform/');
const { chromium } = require('playwright');

const d = path.dirname(fileURLToPath(import.meta.url));
const mime = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent((req.url || '/').split('?')[0]);
  const fp = path.join(d, u === '/' ? 'baner-warsztaty-ai.html' : u);
  if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
    res.writeHead(200, { 'Content-Type': mime[path.extname(fp)] || 'application/octet-stream' });
    fs.createReadStream(fp).pipe(res);
  } else {
    res.writeHead(404); res.end();
  }
});

await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/baner-warsztaty-ai.html`;

const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1200, height: 628 }, deviceScaleFactor: 2 });
await p.goto(url, { waitUntil: 'networkidle' });
await p.waitForSelector('body[data-gotowe]', { timeout: 15000 });
await p.waitForTimeout(400);
await p.screenshot({ path: path.join(d, '..', 'img', 'warsztaty-ai-1200x628.jpg'), type: 'jpeg', quality: 92 });
console.log('Rendered warsztaty-ai-1200x628.jpg (2x HiDPI)');
await b.close();
srv.close();
