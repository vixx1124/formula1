const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 7030;
const PUBLIC = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function serveStatic(urlPath, res) {
  let filePath = path.join(PUBLIC, urlPath === '/' ? '/index.html' : urlPath);
  const ext = path.extname(filePath);
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

function fetchJSON(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'X-Goal-Auth': 'HEY123' } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = req.url;
  const [pathname, query] = url.split('?');
  const params = new URLSearchParams(query || '');
  const id = params.get('id') || 'f4';

  if (pathname === '/go') {
    try {
      const data = await fetchJSON('https://gosnaap.com/api.php');
      const match = data.find(m => String(m.id) === String(id));
      if (!match || !match.servers.length) {
        res.writeHead(404);
        res.end('No servers found');
        return;
      }
      const serverUrl = match.servers[0].url;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ url: serverUrl, title: match.title }));
    } catch (e) {
      res.writeHead(500);
      res.end('API error');
    }
    return;
  }

  if (pathname === '/proxy') {
    const target = params.get('url');
    if (!target) { res.writeHead(400); res.end('missing url'); return; }
    const opts = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 Mobile Safari/537.36'
      }
    };
    https.get(target, opts, (proxyRes) => {
      const headers = { ...proxyRes.headers };
      delete headers['x-frame-options'];
      delete headers['content-security-policy'];
      res.writeHead(proxyRes.statusCode, headers);
      proxyRes.pipe(res);
    }).on('error', () => { res.writeHead(502); res.end('proxy error'); });
    return;
  }

  serveStatic(url, res);
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
