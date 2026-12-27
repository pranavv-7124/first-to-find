// Serves the game and runs every private room.
import { createServer } from 'node:http';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { Room, type Member } from './room';
const PORT = Number(process.env.PORT) || 3000, MAX = Number(process.env.MAX_ROOMS) || 25, SPEED = Number(process.env.SPEED) || 1 /* only for tests */, root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const TYPE: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
interface File { type: string; body: Buffer; gz?: Buffer; tag: string } const files = new Map<string, File>();
const read = (dir: string) => { for (const f of readdirSync(dir)) { const p = path.join(dir, f); if (statSync(p).isDirectory()) { read(p); continue; } const ext = path.extname(f), body = readFileSync(p), gz = /js|css|html/.test(ext) ? existsSync(p + '.gz') ? readFileSync(p + '.gz') : gzipSync(body) : undefined; files.set('/' + path.relative(root, p).split(path.sep).join('/'), { type: TYPE[ext] ?? 'application/octet-stream', body, gz, tag: '"' + createHash('sha1').update(body).digest('base64url').slice(0, 16) + '"' }); } };
read(root); const index = files.get('/index.html'); if (index) files.set('/', index);
const http = createServer((req, res) => {
  const url = (req.url ?? '/').split('?')[0]; if (url === '/health') { res.end('ok'); return; } if (/^first-to-find\./.test(req.headers.host ?? '')) { res.writeHead(302, { location: `https://lowkey-lost.onrender.com${(req.url ?? '/').replace(/^\/+/, '/')}`, 'cache-control': 'no-store' }).end(); return; } /* the old address */ const f = files.get(url); if (!f || req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(404).end('Not found'); return; }
  const h: Record<string, string> = { 'content-type': f.type, etag: f.tag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', vary: 'accept-encoding' }; if (req.headers['if-none-match']?.includes(f.tag)) { res.writeHead(304, h).end(); return; } const gz = f.gz && /\bgzip\b/.test(String(req.headers['accept-encoding'])); if (gz) h['content-encoding'] = 'gzip'; res.writeHead(200, h).end(gz ? f.gz : f.body);
});
const rooms = new Map<string, Room>(), ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ', newCode = () => { for (; ;) { let c = ''; for (let i = 0; i < 5; i++) c += ABC[randomInt(ABC.length)]; if (!rooms.has(c)) return c; } };
const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 32768 });
wss.on('connection', (ws: WebSocket) => {
  let room: Room | null = null, me: Member | null = null, budget = 150, alive = true; const send = (m: unknown) => { if (ws.readyState === ws.OPEN && ws.bufferedAmount < 262144) ws.send(JSON.stringify(m)); };
  const refill = setInterval(() => { budget = Math.min(150, budget + 60); }, 1000), beat = setInterval(() => { if (!alive) { ws.terminate(); return; } alive = false; ws.ping(); }, 10_000); ws.on('pong', () => { alive = true; }); ws.on('error', () => ws.terminate());
  ws.on('close', () => { clearInterval(refill); clearInterval(beat); if (room && me && me.send === send) room.leave(me); });
  ws.on('message', raw => {
    if (--budget < 0) { ws.close(1008, 'Too many messages'); return; } let m: Record<string, unknown>; try { m = JSON.parse(String(raw)); } catch { return; } if (!m || typeof m !== 'object') return; if (m.t === 'p') { send({ t: 'p', at: m.at }); return; }
    if (room && me) { try { room.message(me, m); } catch (e) { console.error('message', e); } return; } if (m.t !== 'join') return; const code = typeof m.code === 'string' ? m.code.toUpperCase().slice(0, 5) : ''; let r: Room | undefined;
    if (code) { r = rooms.get(code); if (!r) { send({ t: 'err', why: `Room ${code.replace(/[^A-Z]/g, '')} does not exist or has closed.` }); return; } } else { if (rooms.size >= MAX) { send({ t: 'err', why: 'All rooms are busy. Try again in a few minutes.' }); return; } const c = newCode(); r = new Room(c); rooms.set(c, r); }
    const got = r.join(m, randomBytes(18).toString('base64url'), send); if (typeof got === 'string') { send({ t: 'err', why: got }); return; } room = r; me = got;
  });
});
let last = performance.now(), acc = 0; setInterval(() => { const now = performance.now(); acc = Math.min(acc + (now - last) * SPEED, 250 * SPEED); last = now; while (acc >= 1000 / 60) { acc -= 1000 / 60; for (const [c, r] of rooms) { if (r.humans) { r.emptySince = 0; try { r.tick(); } catch (e) { console.error('room', c, e); rooms.delete(c); } } else { r.emptySince ||= Date.now(); if (Date.now() - r.emptySince > 90_000) rooms.delete(c); } } } }, 4);
http.listen(PORT, () => console.log(`Lowkey Lost is running: http://localhost:${PORT}`));
