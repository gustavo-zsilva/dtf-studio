import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateDTFSheet } from './main.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const EXTRA_DIR = path.join(ROOT, 'extra-stamps');
const PORT = 3000;
const MAX_BODY = 40 * 1024 * 1024;

function send(res, status, body, headers = {}) {
  const payload = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, headers);
  res.end(payload);
}

function json(res, status, data) {
  send(res, status, data, { 'Content-Type': 'application/json; charset=utf-8' });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function stripAnsi(text) {
  return String(text).replace(/\x1b\[[0-9;]*m/g, '');
}

function safeStampName(name) {
  const base = path.basename(String(name || ''));
  const ext = path.extname(base).toLowerCase();
  if (!base || base.startsWith('.') || (ext !== '.png' && ext !== '.svg')) {
    throw Object.assign(new Error('arquivo inválido; use PNG ou SVG'), { status: 400 });
  }
  return base;
}

function listExtraStamps() {
  fs.mkdirSync(EXTRA_DIR, { recursive: true });
  return fs.readdirSync(EXTRA_DIR).filter((name) => {
    if (name === '.gitkeep' || name.startsWith('.')) return false;
    const full = path.join(EXTRA_DIR, name);
    return fs.statSync(full).isFile();
  });
}

function serveFile(res, filePath, contentType) {
  if (!fs.existsSync(filePath)) {
    json(res, 404, { ok: false, error: 'arquivo não encontrado' });
    return;
  }
  const data = fs.readFileSync(filePath);
  send(res, 200, data, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
  });
}

async function handleRun(req, res) {
  let options = {};
  const raw = await readBody(req);
  if (raw.length) {
    try {
      options = JSON.parse(raw.toString('utf8'));
    } catch {
      json(res, 400, { ok: false, logs: [], error: 'JSON inválido' });
      return;
    }
  }

  const logs = [];
  const orig = { log: console.log, warn: console.warn, error: console.error };
  const capture = (...args) => logs.push(stripAnsi(args.map(String).join(' ')));
  console.log = capture;
  console.warn = capture;
  console.error = capture;

  try {
    await generateDTFSheet({
      formato: options.formato,
      larguraCm: options.larguraCm,
    });
    json(res, 200, { ok: true, logs, error: null });
  } catch (err) {
    json(res, 500, { ok: false, logs, error: err.message || String(err) });
  } finally {
    console.log = orig.log;
    console.warn = orig.warn;
    console.error = orig.error;
  }
}

async function handleSaveStamp(req, res) {
  const raw = await readBody(req);
  let body;
  try {
    body = JSON.parse(raw.toString('utf8'));
  } catch {
    json(res, 400, { ok: false, error: 'JSON inválido' });
    return;
  }
  const filename = safeStampName(body.filename);
  const b64 = String(body.contentBase64 || '').replace(/^data:[^;]+;base64,/, '');
  if (!b64) {
    json(res, 400, { ok: false, error: 'contentBase64 vazio' });
    return;
  }
  fs.mkdirSync(EXTRA_DIR, { recursive: true });
  fs.writeFileSync(path.join(EXTRA_DIR, filename), Buffer.from(b64, 'base64'));
  json(res, 200, { ok: true, files: listExtraStamps() });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const { pathname } = url;

    if (req.method === 'GET' && pathname === '/') {
      serveFile(res, path.join(ROOT, 'index.html'), 'text/html; charset=utf-8');
      return;
    }
    if (req.method === 'POST' && pathname === '/api/run') {
      await handleRun(req, res);
      return;
    }
    if (req.method === 'GET' && pathname === '/api/extra-stamps') {
      json(res, 200, { ok: true, files: listExtraStamps() });
      return;
    }
    if (req.method === 'POST' && pathname === '/api/extra-stamps') {
      await handleSaveStamp(req, res);
      return;
    }
    if (req.method === 'DELETE' && pathname === '/api/extra-stamps') {
      const filename = safeStampName(url.searchParams.get('file'));
      const full = path.join(EXTRA_DIR, filename);
      if (fs.existsSync(full)) fs.unlinkSync(full);
      json(res, 200, { ok: true, files: listExtraStamps() });
      return;
    }
    if (req.method === 'GET' && pathname === '/file/png') {
      serveFile(res, path.join(ROOT, 'bloco_dtf_completo.png'), 'image/png');
      return;
    }
    if (req.method === 'GET' && pathname === '/file/svg') {
      serveFile(res, path.join(ROOT, 'bloco_dtf_completo.svg'), 'image/svg+xml');
      return;
    }

    json(res, 404, { ok: false, error: 'não encontrado' });
  } catch (err) {
    json(res, err.status || 500, { ok: false, error: err.message || String(err) });
  }
});

server.listen(PORT, () => {
  console.log(`UI em http://localhost:${PORT}`);
});
