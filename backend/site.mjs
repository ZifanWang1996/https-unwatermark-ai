import { aggregateEvents } from './aggregate-events.mjs';
import { batchApi } from './batch.mjs';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const id = prefix => prefix + crypto.randomUUID().replaceAll('-', '').slice(0, 16);

export async function siteApi(request, env) {
  const { pathname, origin } = new URL(request.url);
  if (pathname === '/api/_site/events') return aggregateEvents(request, env);
  if (pathname.startsWith('/api/batch/')) return batchApi(request, env, pathname.slice('/api/batch/'.length));
  if (pathname === '/api/auth/config' && request.method === 'GET') return json({ sign_in_ready: false });
  if (pathname === '/api/auth/google/start' && request.method === 'GET') {
    if (request.headers.get('accept')?.includes('text/html')) return Response.redirect(new URL('/', request.url), 302);
    return json({ error: 'google_auth_not_configured' }, 409);
  }
  if (pathname !== '/api/_site/contact') return json({ error: 'not_found' }, 404);
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  if (request.headers.has('origin') && request.headers.get('origin') !== origin) return json({ error: 'invalid_origin' }, 403);
  let input;
  try {
    const text = await request.text();
    if (text.length > 16000) return json({ error: 'too_large' }, 413);
    input = JSON.parse(text);
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error();
  } catch { return json({ error: 'invalid_request' }, 400); }
  const { email, message, name = '' } = input;
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof message !== 'string' || !message.trim() || message.length > 5000 || typeof name !== 'string' || name.length > 150) return json({ error: 'invalid_contact' }, 400);
  try {
    const hour = Math.floor(Date.now() / 3600000);
    const qaVisit = env.SHIPSITE_ENVIRONMENT === 'preview' ? request.headers.get('x-shipsite-qa-visit') : null;
    const visitor = qaVisit ? `qa:${qaVisit.slice(0, 128)}` : `ip:${request.headers.get('CF-Connecting-IP') ?? 'local'}`;
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${hour}:${visitor}`));
    const bucket = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
    const [, count] = await env.DB.batch([
      env.DB.prepare('DELETE FROM contact_throttle WHERE expires <= ?').bind(hour),
      env.DB.prepare('INSERT INTO contact_throttle VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET hits = hits + 1 RETURNING hits').bind(bucket, hour + 1),
    ]);
    if (count.results[0].hits > 8) return json({ error: 'rate_limited' }, 429);
    await env.DB.prepare('INSERT INTO shipsite_contact_messages VALUES (?, ?, ?, ?)').bind(id('msg_'), '/contact/', JSON.stringify({ email, message, name }), new Date().toISOString()).run();
    return json({ ok: true });
  } catch { return json({ error: 'storage_unavailable' }, 503); }
}
