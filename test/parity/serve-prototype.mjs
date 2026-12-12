import { createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';

import { prototypeOrigin } from './origins.mjs';

const approvedHash = '6320b39b83a6fb94ca71f36c9382db5686e3921428346eefe52cc739d62bdf30';
const root = await realpath(process.env.CINEMATIC_PROTOTYPE_DIR ?? 'redesign/prototypes/01-process').catch(() => {
  throw new Error('Set CINEMATIC_PROTOTYPE_DIR to the approved 01-process prototype directory.');
});
const html = await readFile(resolve(root, 'index.html'));
const hash = createHash('sha256').update(html).digest('hex');
if (hash !== approvedHash) throw new Error(`Prototype index.html SHA256 ${hash} != ${approvedHash}`);

const imageTypes = new Map([
  ['.jpg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.svg', 'image/svg+xml']
]);

createServer(async (request, response) => {
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }

    const path = decodeURIComponent(new URL(request.url, prototypeOrigin).pathname);
    let body = html;
    let type = 'text/html; charset=utf-8';
    if (path !== '/' && path !== '/index.html') {
      const imageType = imageTypes.get(extname(path));
      if (!path.startsWith('/img/') || !imageType) {
        response.writeHead(404).end();
        return;
      }
      const file = await realpath(resolve(root, `.${path}`));
      const child = relative(root, file);
      if (isAbsolute(child) || !child.startsWith(`img${sep}`)) {
        response.writeHead(404).end();
        return;
      }
      type = imageType;
      body = await readFile(file);
    }
    response.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(Number(new URL(prototypeOrigin).port), '127.0.0.1', () =>
  console.log(`Approved prototype on ${prototypeOrigin}`)
);
