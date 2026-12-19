import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { webhookCallback } from 'grammy';
import { cfg } from './config.js';
import { bot, setupBot } from './bot.js';
import { api } from './api.js';
import { admin } from './admin.js';
import { authMw } from './auth.js';
import { loadLevels } from './levels.js';

const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '50kb' }));

// simple in-memory rate limit: 120 req/min per IP on /api
const hits = new Map();
setInterval(() => hits.clear(), 60000).unref();
app.use(['/api', '/admin/api'], (req, res, next) => {
  const n = (hits.get(req.ip) || 0) + 1; hits.set(req.ip, n);
  n > 120 ? res.status(429).json({ error: 'Too many requests' }) : next();
});

app.get('/tonconnect-manifest.json', (req, res) => res.json({
  url: cfg.webappUrl || `https://${req.headers.host}`, name: 'KRAG Miner',
  iconUrl: `${cfg.webappUrl || `https://${req.headers.host}`}/logo.png`,
}));
app.use('/api', authMw, api);
app.use('/admin/api', admin);
app.get('/admin', (req, res) => res.sendFile(path.join(pub, 'admin.html')));
app.use(express.static(pub));

await loadLevels();
setInterval(() => loadLevels().catch(() => {}), 5 * 60 * 1000).unref();
await bot.init();
await setupBot();

if (cfg.webhook) {
  const secret = cfg.botToken.split(':')[1].slice(0, 16);
  app.use(`/tg/${secret}`, webhookCallback(bot, 'express'));
  await bot.api.setWebhook(`${cfg.webappUrl}/tg/${secret}`);
} else {
  await bot.api.deleteWebhook();
  bot.start({ onStart: () => console.log('Bot polling started') });
}
app.listen(cfg.port, () => console.log(`KRAG server on :${cfg.port}`));
