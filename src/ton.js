import { cfg } from './config.js';
// Returns KRG jetton balance for a TON address, or null if JETTON_MASTER is not configured.
export async function fetchHold(address) {
  if (!cfg.jettonMaster) return null;
  try {
    const r = await fetch(`https://tonapi.io/v2/accounts/${encodeURIComponent(address)}/jettons/${cfg.jettonMaster}`,
      { headers: cfg.tonapiKey ? { Authorization: `Bearer ${cfg.tonapiKey}` } : {} });
    if (!r.ok) return 0;
    const j = await r.json();
    return Number(j.balance) / 10 ** (j.jetton?.decimals ?? 9);
  } catch { return null; }
}
