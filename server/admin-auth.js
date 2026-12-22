import {createHash, createHmac, timingSafeEqual} from 'node:crypto';
const COOKIE = '__Host-nbss_staff';
const lifetime = 8 * 60 * 60;
const digest = v => createHash('sha256').update(String(v)).digest();
const equal = (a,b) => timingSafeEqual(digest(a),digest(b));
const user = () => process.env.ADMIN_USERNAME || 'nbss';
export function configured() {
  return (process.env.ADMIN_PASSWORD || '').length >= 16 && (process.env.ADMIN_SESSION_SECRET || '').length >= 32;
}
function sign(payload) {
  if (!configured()) return '';
  return createHmac('sha256',process.env.ADMIN_SESSION_SECRET).update(digest(process.env.ADMIN_PASSWORD)).update(payload).digest('base64url');
}
export function validCredentials(username,password) {
  return configured() && equal(username,user()) && equal(password,process.env.ADMIN_PASSWORD);
}
export function sessionCookie() {
  const payload = Buffer.from(JSON.stringify({user:user(), exp:Date.now()+lifetime*1000})).toString('base64url');
  return cookie(payload+'.'+sign(payload),lifetime);
}
const cookie = (value,age) => `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
export const clearCookie = () => cookie('',0);
export function authenticated(req) {
  const value = (req.headers.cookie || '').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
  const match = /^([\w-]+)\.([\w-]+)$/.exec(value||'');
  if (!configured() || !match || !equal(sign(match[1]),match[2])) return false;
  try { const data = JSON.parse(Buffer.from(match[1],'base64url')); return data.user===user() && data.exp>Date.now(); } catch { return false; }
}
