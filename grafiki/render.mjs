// Render banerów: node grafiki/render.mjs (playwright z ~/dev/wlasne/akademia-ai-platform)
import { createRequire } from 'module';
const require = createRequire(process.env.HOME + '/dev/wlasne/akademia-ai-platform/');
const { chromium } = require('playwright');
import path from 'path'; import { fileURLToPath } from 'url';
const d = path.dirname(fileURLToPath(import.meta.url));
const F = { fb: [1200, 628, 'warsztaty-1200x628.jpg'], kw: [1080, 1080, 'warsztaty-1080x1080.jpg'] };
const b = await chromium.launch({ channel: 'chrome' });
for (const [k, [w, h, n]] of Object.entries(F)) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(`file://${d}/baner-warsztaty.html?f=${k}`); await p.waitForSelector('body[data-gotowe]'); await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(d, '..', 'img', n), type: 'jpeg', quality: 88 }); console.log(n);
}
await b.close();
