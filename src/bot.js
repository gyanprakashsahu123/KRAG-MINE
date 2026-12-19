import { Bot, InlineKeyboard } from 'grammy';
import { cfg } from './config.js';
import { ensureUser } from './users.js';

export const bot = new Bot(cfg.botToken);

bot.command('start', async (ctx) => {
  const payload = (ctx.match || '').trim();
  const from = ctx.from;
  await ensureUser({ id: from.id, username: from.username, first_name: from.first_name, language_code: from.language_code },
    payload.startsWith('ref_') ? payload : null).catch(console.error);
  const kb = new InlineKeyboard().webApp('⛏ Open KRAG Miner', cfg.webappUrl);
  await ctx.reply(
    `Welcome to KRAG, ${from.first_name}!\n\nMine KRG every 24h, complete tasks, check in daily and invite friends for a lifetime 5% share of their claims.`,
    { reply_markup: kb });
});

export async function setupBot() {
  await bot.api.setChatMenuButton({ menu_button: { type: 'web_app', text: 'Mine', web_app: { url: cfg.webappUrl } } }).catch(() => {});
  await bot.api.setMyCommands([{ command: 'start', description: 'Open the miner' }]).catch(() => {});
}
export const notify = (id, text) => bot.api.sendMessage(id, text).catch(() => {});
