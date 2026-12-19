import { createClient } from '@supabase/supabase-js';
import { cfg } from './config.js';
export const sb = createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: false } });
