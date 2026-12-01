import { readFileSync, writeFileSync } from 'node:fs';
const file = new URL('../.env', import.meta.url);
let raw = ''; try { raw = readFileSync(file, 'utf8'); } catch { throw Error('Copia .env.example a .env y configura Supabase.'); }
const env = Object.fromEntries(raw.split(/\r?\n/).filter(x=>x.trim() && !x.trim().startsWith('#') && x.includes('=')).map(x=>{const i=x.indexOf('=');return [x.slice(0,i).trim(),x.slice(i+1).trim().replace(/^(["'])(.*)\1$/,'$2')];}));
const url=env.SUPABASE_URL; const key=env.SUPABASE_PUBLISHABLE_KEY;
if(!url || !/^https:\/\/[^/]+\.supabase\.co\/?$/.test(url) || url.includes('TU_PROYECTO')) throw Error('SUPABASE_URL inválida');
if(!key || !(key.startsWith('sb_publishable_') || key.startsWith('eyJ'))) throw Error('Usa exclusivamente la clave pública publishable o anon.');
if(key.startsWith('eyJ')) { const payload=JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString()); if(payload.role!=='anon') throw Error('No se permite una clave JWT privilegiada.'); }
writeFileSync(new URL('../src/environments/supabase.generated.ts',import.meta.url),`export const supabaseConfig = ${JSON.stringify({url,key})} as const;\n`);
