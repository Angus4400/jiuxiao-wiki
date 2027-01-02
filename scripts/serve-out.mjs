import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve(process.cwd(), 'out');
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '/jiuxiao-wiki';
const PORT = Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function sendFile(res, filePath, status = 200) {
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(status, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': filePath.includes('/assets/derived/') ? 'public, max-age=31536000, immutable' : 'public, max-age=60',
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const rawUrl = (req.url || '/').split('?')[0];
  let decoded;
  try {
    decoded = decodeURIComponent(rawUrl);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  if (decoded === '/' || decoded === BASE_PATH) {
    res.writeHead(302, { Location: `${BASE_PATH}/` });
    res.end();
    return;
  }

  if (!decoded.startsWith(`${BASE_PATH}/`)) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  const rel = decoded.slice(BASE_PATH.length);
  const safeRel = path.normalize(rel).replace(/^(\.\.(\/|\\|$))+/, '');
  let target = path.join(OUT_DIR, safeRel);

  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    const idx = path.join(target, 'index.html');
    if (fs.existsSync(idx)) return sendFile(res, idx, 200);
  }
  if (fs.existsSync(target) && fs.statSync(target).isFile()) {
    return sendFile(res, target, 200);
  }
  const htmlAlt = path.join(target + '.html');
  if (fs.existsSync(htmlAlt) && fs.statSync(htmlAlt).isFile()) {
    return sendFile(res, htmlAlt, 200);
  }

  const notFound = path.join(OUT_DIR, '404.html');
  if (fs.existsSync(notFound)) {
    return sendFile(res, notFound, 404);
  }
  res.writeHead(404);
  res.end('404 Not Found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Static wiki server listening at http://127.0.0.1:${PORT}${BASE_PATH}/`);
});
