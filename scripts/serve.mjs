import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const port = Number(process.env.PORT ?? 4173);
const prefix = '/practica-5-1-cv-iot/';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream',
  '.md': 'text/plain; charset=utf-8', '.map': 'application/json' };
const allowed = /^(index\.html|(?:js|css|assets)\/[a-z0-9_./-]+)$/i;

createServer(async (req, res) => {
  if (!['HEAD', 'GET'].includes(req.method)) { res.writeHead(405); res.end(); return; }
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const relative = (pathname.startsWith(prefix) ? pathname.slice(prefix.length) : pathname.slice(1)) || 'index.html';
    if (!allowed.test(relative) || relative.split('/').some(part => part.startsWith('.'))) {
      res.writeHead(404); res.end(); return;
    }
    const file = join(root, relative);
    const metadata = await stat(file);
    if (!metadata.isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'text/plain',
      'Content-Length': metadata.size, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    if (req.method === 'HEAD') res.end();
    else createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404); res.end();
  }
}).listen(port, 'localhost', () => console.log('IoT Vision Control · http://localhost:' + port + prefix));
