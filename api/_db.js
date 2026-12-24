import { neon } from '@neondatabase/serverless';
import { jwtVerify } from 'jose';

let cachedSql;
export function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured');
  if (!cachedSql) cachedSql = neon(process.env.DATABASE_URL);
  return cachedSql;
}
export function reply(res, status, payload) {
  res.status(status).setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  return res.end(JSON.stringify(payload));
}
export async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}
function cookieValue(req, name) {
  const raw = req.headers.cookie || '';
  const part = raw.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='));
  return part ? decodeURIComponent(part.slice(name.length+1)) : '';
}
export async function requireAdmin(req, res) {
  const token = cookieValue(req,'savane_admin');
  if (!token || !process.env.ADMIN_JWT_SECRET) { reply(res,401,{error:'Unauthorized'}); return null; }
  try {
    const key = new TextEncoder().encode(process.env.ADMIN_JWT_SECRET);
    const { payload } = await jwtVerify(token,key);
    const rows = await db().query('SELECT id,email,role FROM public.admin_users WHERE id=$1 AND is_active=true LIMIT 1',[payload.sub]);
    if (!rows.length) { reply(res,401,{error:'Session expired'}); return null; }
    return rows[0];
  } catch {
    reply(res,401,{error:'Unauthorized'});
    return null;
  }
}
export function setSession(res, token) {
  res.setHeader('Set-Cookie', 'savane_admin='+encodeURIComponent(token)+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800');
}
export function clearSession(res) {
  res.setHeader('Set-Cookie','savane_admin=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0');
}
