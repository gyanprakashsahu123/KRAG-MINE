import crypto from 'node:crypto';
import { cfg } from './config.js';
import { ensureUser } from './users.js';

export function parseInitData(raw) {
  try {
    const p = new URLSearchParams(raw); const hash = p.get('hash'); p.delete('hash');
    const str = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
    const secret = crypto.createHmac('sha256', 'WebAppData').update(cfg.botToken).digest();
    const h = crypto.createHmac('sha256', secret).update(str).digest('hex');
    if (!hash || h.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(h), Buffer.from(hash))) return null;
    if (Date.now() / 1000 - Number(p.get('auth_date')) > 86400) return null;
    return { user: JSON.parse(p.get('user')), start: p.get('start_param') };
  } catch { return null; }
}

export async function authMw(req, res, next) {
  try {
    let tu, start;
    const dev = req.headers['x-dev-user'];
    if (cfg.devMode && dev) { tu = { id: +dev, username: 'dev' + dev, first_name: 'Dev' }; start = req.headers['x-dev-start']; }
    else {
      const a = req.headers.authorization || '';
      const parsed = a.startsWith('tma ') ? parseInitData(a.slice(4)) : null;
      if (!parsed?.user?.id) return res.status(401).json({ error: 'Open this app from Telegram' });
      tu = parsed.user; start = parsed.start;
    }
    const u = await ensureUser(tu, start);
    if (u.banned) return res.status(403).json({ error: 'Account banned' });
    req.user = u; next();
  } catch (e) { console.error(e); res.status(500).json({ error: 'server_error' }); }
}

export function adminMw(req, res, next) {
  const t = (req.headers.authorization || '').replace(/^Bearer /, '');
  const a = Buffer.from(t), b = Buffer.from(cfg.adminToken);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(401).json({ error: 'unauthorized' });
  next();
}
