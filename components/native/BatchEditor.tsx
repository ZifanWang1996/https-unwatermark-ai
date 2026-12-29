'use client';
import { track } from '@/lib/shipsite-events';
import { useEffect, useRef, useState } from 'react';
import { paintMask, selectionBytes, type MaskEdit } from '@/lib/photo-mask';
import { repairPhoto } from '@/lib/photo-repair-client';

type Item = { file: File; url: string; width: number; height: number; edits: MaskEdit[] };
type Result = { blob: Blob; url: string };
type Allowance = { plan: string; remaining: number; perBatch: number };
const messages: Record<string,string> = { not_connected: 'Batch subscriptions are not connected yet.', sign_in_required: 'Sign in to use your batch allowance.', denied: 'An active batch subscription is required.', exceeded: 'This batch exceeds your available allowance.' };
async function access(action: string, body?: object): Promise<Allowance> {
  const response = await fetch(`/api/batch/${action}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  const data = await response.json();
  if (!response.ok) throw Error(messages[data.error] ?? 'Could not check batch access. Please retry.');
  return data;
}
export function BatchEditor() {
  const [items, setItems] = useState<Item[]>([]), [index, select] = useState(0), [results, setResults] = useState<Result[]>([]);
  const [mode, setMode] = useState<MaskEdit['mode']>('brush'), [size, setSize] = useState(36), [draft, setDraft] = useState<MaskEdit>();
  const [message, say] = useState(''), [allowance, setAllowance] = useState<Allowance>(), [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null), drag = useRef<MaskEdit | undefined>(undefined), job = useRef<AbortController | undefined>(undefined), reservation = useRef('');
  const [practice, setPractice] = useState(false);
  const currentItems = items;
  const photo = items[index];
  const scale = photo ? Math.min(1, 720 / Math.max(photo.width, photo.height)) : 1;
  const urls = useRef<string[]>([]);
  const [after, showAfter] = useState<number[]>([]);
  useEffect(() => () => { job.current?.abort(); urls.current.forEach(url => URL.revokeObjectURL(url)); }, []);
  useEffect(() => () => results.forEach(result => URL.revokeObjectURL(result.url)), [results]);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !photo) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    paintMask(ctx, draft ? [...photo.edits, draft] : photo.edits, photo.width, photo.height);
  }, [photo, draft, scale]);
  async function load(files: File[]) {
    if (!files.length) return;
    if (files.length > 25) { say('Choose no more than 25 photos.'); return; }
    setBusy(true); say('Reading photos…');
    const next: Item[] = [];
    try {
      for (const file of files) {
        if (!['image/jpeg', 'image/png'].includes(file.type)) throw Error();
        const bitmap = await createImageBitmap(file);
        const { width, height } = bitmap; bitmap.close();
        next.push({ file, width, height, url: URL.createObjectURL(file), edits: [] });
      }
    } catch {
      next.forEach(item => URL.revokeObjectURL(item.url));
      say('Could not read the selection. Choose readable JPEG or PNG photos and try again.'); setBusy(false); return;
    }
    urls.current.forEach(url => URL.revokeObjectURL(url)); urls.current = next.map(item => item.url);
    setPractice(false); showAfter([]); setItems(next); select(0); setResults([]); setAllowance(undefined);
    try { setAllowance(await access('status')); say(''); } catch (error) { say((error as Error).message); }
    finally { setBusy(false); }
  }
  function change(edits: MaskEdit[]) {
    setItems(current => current.map((item, i) => i === index ? { ...item, edits } : item));

  }
  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: (event.clientX - box.left) / box.width * photo.width, y: (event.clientY - box.top) / box.height * photo.height };
  }
  async function demo() {
    setBusy(true); say('Loading two practice photos…');
    const pair: Item[] = [];
    try {
      for (const name of ['astronaut-practice','table-practice']) {
        const response = await fetch(`/images/${name}.png`);
        if (!response.ok) throw Error();
        const file = new File([await response.blob()], `${name}.png`, {type:'image/png'});
        const bitmap = await createImageBitmap(file);
        const {width,height} = bitmap; bitmap.close();
        pair.push({file,width,height,url:URL.createObjectURL(file),edits:[{mode:'rectangle',size:36,points:[{x:36,y:40},{x:110,y:63}]}]});
      }
    } catch {
      pair.forEach(item=>URL.revokeObjectURL(item.url));
      say('Could not load practice photos. Check your connection and retry.'); setBusy(false); return;
    }
    urls.current.forEach(url=>URL.revokeObjectURL(url)); urls.current=pair.map(item=>item.url);
    setItems(pair); setPractice(true); select(0); setResults([]); setAllowance(undefined);
    await start(pair,true);
  }
  async function start(items: Item[] = currentItems, free = practice) {
    if (job.current) return;
    if (!items.length || items.some(item => !item.edits.length)) { say('Mask a mark on each photo before starting.'); return; }
    const controller = new AbortController(), id = crypto.randomUUID(), next: Result[] = [];
    job.current = controller; setBusy(true); say(free ? 'Preparing practice photos…' : 'Checking allowance…');
    try {
      if (!free) setAllowance(await access('reserve', { id, count: items.length }));
      if (!free && !controller.signal.aborted) track("task_start", {});
      for (const [i, item] of items.entries()) {
        controller.signal.throwIfAborted();
        const { mask, selected } = selectionBytes(item.edits, item.width, item.height);
        if (!selected) throw Error(`Photo ${i + 1} has an empty mask.`);
        const { blob } = await repairPhoto(item.file, mask, item.width, item.height, controller.signal, ({ stage }) => say(`${stage === 'decode' ? 'Reading' : stage === 'encode' ? 'Encoding' : 'Repairing'} photo ${i + 1} of ${items.length}…`));
        next.push({ blob, url: URL.createObjectURL(blob) });
      }
      controller.signal.throwIfAborted();
      if (!free) setAllowance(await access('complete', { id })); reservation.current = id;
      showAfter(next.map((_,i)=>i)); setResults(next); say(`${next.length} ${next.length === 1 ? 'photo' : 'photos'} repaired`);
      if (!free) track("task_complete", {});
    } catch (error) {
      if (!free && !controller.signal.aborted) track("task_error", {});
      next.forEach(result => URL.revokeObjectURL(result.url));
      let update = '';
      if (!free) try { setAllowance(await access('release', { id })); update = ' Allowance updated.'; } catch { /* Access may never have been granted. */ }
      say((controller.signal.aborted ? 'Batch canceled.' : (error as Error).message) + update);
    } finally { job.current = undefined; setBusy(false); }
  }
  async function download() {
    setBusy(true);
    try {
      const { makeBatchZip } = await import('@/lib/batch-zip').catch(()=>{throw Error('ZIP exporter could not load. Check your connection and retry export.');});
      const blob = await makeBatchZip(results.map(result => result.blob));
      if (!practice) setAllowance(await access('export', { id: reservation.current }));
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = 'repaired-photos.zip'; link.click();
      if (!practice) track("export", { format: "zip" });
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (error) { say((error as Error).message); } finally { setBusy(false); }
  }
  return <section id="batch-repair" className="repair-bench photo-editor batch-editor" data-tool-id="batch-photo" data-capability="batch-photo" data-operation="batch-repair-and-export" aria-labelledby="batch-title">
    <h2 id="batch-title">Batch repair</h2>
    <p>Mask each photo and export the full-size PNGs together. Photos stay on this device.</p>
    <p><button type="button" aria-controls="batch-status" disabled={busy} onClick={()=>void demo()}>Try two practice photos</button> NASA portrait and tabletop · $0 · no allowance used</p>
    <label htmlFor="batch-photos">Choose photos</label>{' '}
    <input id="batch-photos" name="photos" data-tool-input="photos" style={{ maxWidth: '100%' }} type="file" multiple accept="image/jpeg,image/png" disabled={busy} onChange={event => { void load(Array.from(event.currentTarget.files ?? [])); event.currentTarget.value = ''; }} />
    <details><summary>More options</summary><div className="batch-controls">
      <label>Mask tool <select id="batch-mask-mode" name="mask-mode" data-tool-input="mask-mode" value={mode} onChange={event => setMode(event.target.value as MaskEdit['mode'])}><option value="brush">Brush</option><option value="rectangle">Rectangle</option><option value="erase">Eraser</option></select></label>
      <label>Brush size <input type="range" min="6" max="120" value={size} onChange={event => setSize(+event.target.value)} /></label>
    </div></details>
    {!!items.length && <div className="batch-controls">{items.map((item, i) => <button key={item.url} data-batch-item type="button" disabled={busy} aria-pressed={i === index} onClick={() => select(i)}>Photo {i + 1}</button>)}</div>}
    {photo && <><p>Draw over the mark, or press Enter on the canvas to mask its center.</p>
      <div className="batch-frame" style={{ width: Math.round(photo.width * scale) }}>
        <img src={photo.url} alt={`Photo ${index + 1} to mask`} />
        <canvas ref={canvas} width={Math.max(1, Math.round(photo.width * scale))} height={Math.max(1, Math.round(photo.height * scale))} data-mask-canvas tabIndex={0} aria-label="Photo mask editor"
          onKeyDown={event => { if (event.key !== 'Enter' || busy) return; event.preventDefault(); const x = photo.width / 2, y = photo.height / 2; change([...photo.edits, { mode, size, points: mode === 'rectangle' ? [{ x: x * .8, y: y * .8 }, { x: x * 1.2, y: y * 1.2 }] : [{ x, y }] }]); }}
          onPointerDown={event => { if (busy || !event.isPrimary) return; event.currentTarget.focus(); event.currentTarget.setPointerCapture(event.pointerId); drag.current = { mode, size, points: [point(event)] }; setDraft(drag.current); }}
          onPointerMove={event => { if (!drag.current || !event.isPrimary) return; drag.current = { ...drag.current, points: [...drag.current.points, point(event)] }; setDraft(drag.current); }}
          onPointerUp={event => { if (!event.isPrimary) return; const edit = drag.current; if (edit && (edit.mode !== 'rectangle' || edit.points.length > 1)) change([...photo.edits, edit]); drag.current = undefined; setDraft(undefined); }}
          onPointerCancel={() => { drag.current = undefined; setDraft(undefined); }} />
      </div><button type="button" disabled={busy || !photo.edits.length} onClick={() => change(photo.edits.slice(0, -1))}>Undo mask edit</button>
    </>}
    {allowance && <p data-shipsite-plan={allowance.plan}>{allowance.plan}: {allowance.remaining} photos remaining this month · {allowance.perBatch} per batch</p>}
    {!practice && !!items.length && <p>Allowance used on successful repair: {items.length} {items.length === 1 ? 'photo' : 'photos'}.</p>}
    <div className="batch-controls"><button type="button" aria-controls="batch-status" data-primary-action data-tool-primary data-primary className="primary" disabled={busy} onClick={() => void start()}>Repair batch</button>{busy && job.current && <button type="button" onClick={() => job.current?.abort()}>Cancel batch</button>}</div>
    <p id="batch-status" role="status">{message}</p>
    {!!results.length && <><h3>Batch results</h3>{results.map((result, i) => <figure key={result.url} data-batch-result>
      <img loading="lazy" className="batch-result-image" alt={`${after.includes(i) ? 'Repaired' : 'Original'} photo ${i + 1}`} src={after.includes(i) ? result.url : items[i].url} />
      <figcaption>Photo {i + 1} · {items[i].width} × {items[i].height} PNG</figcaption>
      <button type="button" aria-pressed={after.includes(i)} onClick={() => showAfter(current => current.includes(i) ? current.filter(value => value !== i) : [...current, i])}>Show {after.includes(i) ? 'original' : 'repaired'} photo {i + 1}</button>
    </figure>)}<button type="button" disabled={busy} onClick={() => void download()}>Export batch as ZIP</button>
    {!practice && <small>How did the repairs turn out? <a href="/contact/" target="_blank" rel="noopener noreferrer">Share feedback (opens in a new tab)</a></small>}
    </>}
  </section>;
}
