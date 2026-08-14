/*
 * Zero-dependency static file server. Run `npm start` (or `node server.js`)
 * and open the printed URL. Serves everything under ./public.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 4321;
const ROOT = path.join(__dirname, 'public');
const GUIDES = path.join(ROOT, 'guides');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  // Served as plain text so guides.html can fetch and render them, and so a
  // direct hit in the browser displays instead of downloading.
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

// Title comes from the first `# heading` in the file, falling back to the
// filename. Cheap enough to read on every request for a handful of guides.
function listGuides() {
  let files;
  try {
    files = fs.readdirSync(GUIDES);
  } catch (e) {
    return [];
  }
  return files
    .filter((f) => f.toLowerCase().endsWith('.md'))
    .map((f) => {
      const full = path.join(GUIDES, f);
      const entry = { file: f, title: f.replace(/\.md$/i, ''), modified: null, size: 0 };
      try {
        const stat = fs.statSync(full);
        entry.modified = stat.mtime.toISOString();
        entry.size = stat.size;
        const heading = fs.readFileSync(full, 'utf8').split('\n').find((l) => /^#\s+\S/.test(l));
        if (heading) entry.title = heading.replace(/^#\s+/, '').trim();
      } catch (e) {}
      return entry;
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}

const server = http.createServer((req, res) => {
  // Strip query string, default to index.html.
  // test-users.html is the main page; index.html (the random-batch generator)
  // is still served if requested directly, just not linked from the UI.
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/test-users.html';

  if (urlPath === '/api/guides') {
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    res.end(JSON.stringify(listGuides()));
    return;
  }

  // Resolve inside ROOT and guard against path traversal.
  const filePath = path.join(ROOT, urlPath);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log(`\n  GTM mock generator running:  http://localhost:${PORT}\n`);
});
