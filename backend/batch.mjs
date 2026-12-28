const reply = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const fail = (error,status) => reply({error},status);
const live = `(state='completed' OR (state='reserved' AND expires>?))`;
export async function batchApi(request, env, action) {
 const status = action === 'status';
 if (!['status','reserve','complete','release','export'].includes(action)) return fail('not_found',404);
 if (request.method !== (status?'GET':'POST')) return fail('method_not_allowed',405);
 if (!status && request.headers.get('origin') !== new URL(request.url).origin) return fail('invalid_origin',403);
 if (!env.DB || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return fail('not_connected',503);
 const token = request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-batch-session=([a-f0-9]{64})(?:;|$)/)?.[1];
 if (!token) return fail('sign_in_required',401);
 const now = Date.now(), month = new Date(now).toISOString().slice(0,7);
 const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
 const hash = Array.from(new Uint8Array(digest), x=>x.toString(16).padStart(2,'0')).join('');
 try {
  const db=env.DB;
  const session=await db.prepare('SELECT account FROM batch_sessions WHERE token_hash=? AND expires>?').bind(hash,now).first();
  if (!session) return fail('sign_in_required',401);
  const {account}=session;
  const entitlement=await db.prepare('SELECT plan FROM batch_entitlements WHERE account=? AND expires>?').bind(account,now).first();
  const plan=entitlement?.plan, limit=plan==='studio'?500:plan==='catalog'?100:0, perBatch=plan==='studio'?25:10;
  if (!status) {
   let input;
   try { const text=await request.text(); if(text.length>256) throw Error(); input=JSON.parse(text); } catch { return fail('invalid_request',400); }
   const {id,count}=input ?? {};
   if (typeof id!=='string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) return fail('invalid_request',400);
   if (action==='release') await db.prepare("UPDATE batch_jobs SET state='released' WHERE account=? AND id=? AND state='reserved'").bind(account,id).run();
   if (!limit) return fail('denied',403);
   if (action==='reserve') {
    if (!Number.isInteger(count) || count<1 || count>perBatch) return fail('exceeded',409);
    await db.prepare(`INSERT INTO batch_jobs(account,id,month,count,state,expires)
     SELECT ?,?,?,?,'reserved',? WHERE EXISTS(SELECT 1 FROM batch_entitlements WHERE account=? AND plan=? AND expires>?)
     AND ? + (SELECT COALESCE(SUM(count),0) FROM batch_jobs WHERE account=? AND month=? AND ${live}) <= ?
     ON CONFLICT(account,id) DO NOTHING`).bind(account,id,month,count,now+3600000,account,plan,now,count,account,month,now,limit).run();
   }
   if (action==='complete') await db.prepare("UPDATE batch_jobs SET state='completed' WHERE account=? AND id=? AND state='reserved' AND expires>? AND EXISTS(SELECT 1 FROM batch_entitlements WHERE account=? AND expires>?)").bind(account,id,now,account,now).run();
   if (action!=='release') {
    const job=await db.prepare('SELECT state,count,expires,month FROM batch_jobs WHERE account=? AND id=?').bind(account,id).first();
    const accepted=action==='reserve' ? job?.state==='reserved' && job.expires>now && job.month===month && job.count===count : job?.state==='completed';
    if (!accepted) return fail(action==='reserve'?'exceeded':'denied',action==='reserve'?409:403);
   }
  }
  if (!limit) return fail('denied',403);
  const usage=await db.prepare(`SELECT COALESCE(SUM(count),0) AS used FROM batch_jobs WHERE account=? AND month=? AND ${live}`).bind(account,month,now).first();
  return reply({plan,remaining:Math.max(0,limit-usage.used),perBatch});
 } catch { return fail('not_connected',503); }
}
