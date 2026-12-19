import { sb } from './db.js';
let L = [];
export async function loadLevels() { const { data } = await sb.from('levels').select('*').order('level'); L = data || []; }
export const levelFor = (hold) => { let c = L[0]; for (const l of L) { if (l.hold <= hold) c = l; else break; } return c; };
export const nextLevel = (lv) => L.find((l) => l.level === lv.level + 1) || null;
export const allLevels = () => L;
