// Aggregate counters only. Drop identifiers, campaign strings and user content.
const names = new Set(['page_view', 'file_selected', 'file_ready', 'task_start', 'task_complete', 'task_error', 'export', 'price_view', 'cta_click', 'batch_offer_click', 'paywall_shown']);
const paths = new Set(['/', '/about/', '/pricing/', '/contact/', '/privacy/', '/terms/', '/refund/']);
export async function aggregateEvents(request, env) {
  const reply = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
  if (request.method !== 'POST') return reply(405);
  const h = request.headers;
  if (h.get('Origin') !== new URL(request.url).origin) return reply(403);
  if (h.get('DNT') === '1' || h.get('Sec-GPC') === '1') return reply(204);
  if (h.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return reply(415);
  let e;
  try {
    const reader = request.body.getReader(), decoder = new TextDecoder('utf-8', { fatal: true });
    let text = '', size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 4096) { await reader.cancel(); return reply(413); }
      text += decoder.decode(value, { stream: true });
    }
    e = JSON.parse(text + decoder.decode());
  } catch { return reply(400); }
  if (!names.has(e?.name) || !paths.has(e.path)) return reply(400);
  const input = e.props ?? {}, props = {};
  if (input.probe === 1 || h.get('X-Shipsite-Probe') === '1' || h.has('X-Shipsite-Qa-Visit')) props.probe = 1;
  if (e.name === 'page_view' && input.entrance === true) props.entrance = true;
  if (typeof input.site_version_id === 'string' && /^ver_[A-Za-z0-9_.-]{1,124}$/.test(input.site_version_id)) props.site_version_id = input.site_version_id;
  try {
    await env.DB.prepare("INSERT INTO shipsite_events(id,name,path,props,occurred_at,sid) VALUES (?,?,?,?,?,'')")
      .bind('evt_' + crypto.randomUUID().replaceAll('-', '').slice(-16), e.name, e.path, JSON.stringify(props), new Date().toISOString()).run();
    return reply(204);
  } catch { return reply(503); }
}
