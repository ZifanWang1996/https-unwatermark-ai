'use client';
import { useEffect, useRef, useState } from 'react';
import { paintMask, selectionBytes, type MaskEdit } from '@/lib/photo-mask';
import { repairPhoto, type RepairProgress } from '@/lib/photo-repair-client';
import type { UiStrings } from '@/lib/ui-strings';
type Photo = { file: File; url: string; width: number; height: number; example: boolean };
export function PhotoEditor({t}: {t: UiStrings}) {
 const [photo, setPhoto] = useState<Photo>();
 const [edits, setEdits] = useState<MaskEdit[]>([]);
 const [draft, setDraft] = useState<MaskEdit>();
 const [mode, setMode] = useState<MaskEdit['mode']>('brush');
 const [size, setSize] = useState(36);
 const [zoom, setZoom] = useState(100);
 const [output, setOutput] = useState('');
 const [before, setBefore] = useState(false);
 const [invalid, setInvalid] = useState(false);
 const [error, setError] = useState('');
 const [progress, setProgress] = useState<RepairProgress>();
 const [exampleStatus, setExampleStatus] = useState('');
 const [drag, setDrag] = useState(false);
 const picker = useRef<HTMLInputElement>(null);
 const choose = useRef<HTMLButtonElement>(null);
 const canvas = useRef<HTMLCanvasElement>(null);
 const gesture = useRef<MaskEdit | undefined>(undefined);
 const active = useRef<AbortController | undefined>(undefined);
 const generation = useRef(0);
 useEffect(() => () => { active.current?.abort(); generation.current++; }, []);
 useEffect(() => () => { if(photo) URL.revokeObjectURL(photo.url); },[photo]);
 useEffect(() => () => { if(output) URL.revokeObjectURL(output); },[output]);
 useEffect(() => {
  const target = canvas.current, ctx = target?.getContext('2d');
  if (!photo || !target || !ctx) return;
  ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,target.width,target.height);
  if (output || progress) return;
  ctx.scale(target.width/photo.width,target.height/photo.height);
  paintMask(ctx,draft ? [...edits,draft] : edits,photo.width,photo.height);
 },[photo,edits,draft,output,progress]);
 async function load(file?: File, example = false, id = generation.current + 1) {
  if (!file) return;
  generation.current = id; setInvalid(false);
  if (!example) setExampleStatus('');
  try {
   const bytes = new Uint8Array(await file.slice(0,8).arrayBuffer());
   if (![137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b) && !(bytes[0]===255 && bytes[1]===216 && bytes[2]===255)) throw Error();
   const bitmap = await createImageBitmap(file), {width,height} = bitmap; bitmap.close();
   if (id !== generation.current) return;
   active.current?.abort(); active.current=undefined; setProgress(undefined);
   const nextPhoto = {file,width,height,example,url:URL.createObjectURL(file)};
   const preset: MaskEdit[] = example ? [{mode:'rectangle',size:36,points:[{x:36,y:40},{x:106,y:63}]}] : [];
   setPhoto(nextPhoto); edit(preset); setZoom(100); gesture.current=undefined; setDraft(undefined);
   if (example) await run(nextPhoto,preset);
  } catch { if(id===generation.current) { if (example) throw Error('Invalid example photo'); setInvalid(true); } }
 }
 async function loadExample() {
  const id = ++generation.current;
  setExampleStatus('Loading Space Shuttle portrait…');
  setInvalid(false);
  try {
   const response = await fetch('/images/astronaut-practice.png');
   if (!response.ok) throw Error();
   const blob = await response.blob();
   if (id !== generation.current) return;
   await load(new File([blob], 'space-shuttle-portrait.png', {type:'image/png'}), true, id);
   if (id === generation.current) setExampleStatus('');
  } catch {
   if (id === generation.current) setExampleStatus('Could not load the example. Check your connection and try again or choose a photo.');
  }
 }
 function edit(next: MaskEdit[]) { setEdits(next); setOutput(''); setError(''); }
 async function run(photoInput = photo, selection = edits) {
  const photo = photoInput, edits = selection;
  if (!photo) { choose.current?.focus(); return; }
  if (!edits.length) { canvas.current?.focus(); return; }
  if (active.current) return;
  const job = new AbortController(); active.current = job;
  setError(''); setProgress({stage:'decode',completed:0,total:3});
  try {
   await new Promise<void>(resolve => requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
   if(job.signal.aborted) return;
   const {mask,selected} = selectionBytes(edits,photo.width,photo.height);
   if (!selected) throw Error('empty');
   const patched = await repairPhoto(photo.file,mask,photo.width,photo.height,job.signal,setProgress);
   if (!job.signal.aborted) { setOutput(URL.createObjectURL(patched.blob)); setBefore(false); }
  } catch(e) { if (!job.signal.aborted) setError(e instanceof Error && e.message==='engine' ? 'The local repair engine could not load. Check your connection and try again.' : e instanceof Error && e.message==='empty' ? t.emptyMask : t.repairError); }
  finally { if(active.current===job) { active.current=undefined; setProgress(undefined); } }
 }
 function centerSelection(p: Photo): MaskEdit[] {
  const x = p.width / 2, y = p.height / 2;
  const r = Math.min(32, Math.max(2, Math.round(Math.min(x,y) * 0.035)), x, y);
  return [{mode:'rectangle',size:2*r,points:[{x:x-r,y:y-r},{x:x+r,y:y+r}]}];
 }
 function previewCenter() {
  if (!photo || progress || edits.length || active.current) return;
  // Temporary preview only. The user's own brush selections stay independent.
  void run(photo, centerSelection(photo));
 }
 function point(event: React.PointerEvent<HTMLCanvasElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  return {x: Math.min(photo!.width,Math.max(0,(event.clientX-rect.left)/rect.width*photo!.width)),y: Math.min(photo!.height,Math.max(0,(event.clientY-rect.top)/rect.height*photo!.height))};
 }
 useEffect(() => { if (photo?.example) canvas.current?.focus({preventScroll:true}); }, [photo]);
 const scale = photo ? Math.min(1,1024/Math.max(photo.width,photo.height)) : 1;
 return <div data-tool-id="single-photo" data-state={progress ? "working" : error ? "error" : output ? "success" : "idle"} data-capability="single-photo" data-operation="mask-and-export" className="photo-editor">
  <div className={`drop${drag?' drag-over':''}${photo?' drop-loaded':''}`} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);void load(e.dataTransfer.files[0]);}}>
   <input id="photo" name="photo" data-tool-input="photo" type="file" accept="image/jpeg,image/png" hidden ref={picker} aria-label={t.choosePhoto} onChange={e=>{void load(e.target.files?.[0]);e.target.value='';}}/>
   <button type="button" ref={choose} onClick={()=>picker.current?.click()}>{photo?t.replacePhoto:t.choosePhoto}</button>
   {!photo && <><p>{t.photoHint}</p><div role="group" aria-describedby="example-credit"><button type="button" data-shipsite-example aria-controls="photo-preview" onClick={()=>void loadExample()}>Try example: Space Shuttle portrait</button></div></>}
   {(!photo || photo.example) && <p id="example-credit" data-shipsite-example-credit>Photo: <a href="https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.astronaut">NASA via scikit-image</a> (public domain; practice mark added).</p>}
   <p role="status" hidden={!exampleStatus}>{exampleStatus}</p>
   {invalid && <p role="alert">{t.badPhoto}</p>}
  </div>
  <div id="photo-preview" aria-live="polite" hidden={!photo}>
  {photo && <div className="photo-stage"><div className="photo-plane" style={{width:`${zoom}%`, aspectRatio:`${photo.width}/${photo.height}`}}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={output&&!before?output:photo.url} alt={output&&!before?t.after:t.before} draggable={false}/>
    <canvas ref={canvas} data-mask-canvas data-paint-canvas tabIndex={0} aria-label={t.maskCanvas} width={Math.max(1,Math.round(photo.width*scale))} height={Math.max(1,Math.round(photo.height*scale))}
     onPointerDown={e=>{if(progress||!e.isPrimary||e.button!==0)return;e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);gesture.current={mode,points:[point(e)],size};setDraft(gesture.current);}}
     onPointerMove={e=>{const current=gesture.current;if(!current||!e.currentTarget.hasPointerCapture(e.pointerId))return;const p=point(e);gesture.current={...current,points:current.mode==='rectangle'?[current.points[0],p]:[...current.points,p]};setDraft(gesture.current);}}
     onPointerUp={e=>{const current=gesture.current;if(!current||!e.currentTarget.hasPointerCapture(e.pointerId))return;const p=point(e), start=current.points[0];if(current.mode!=='rectangle'||(p.x!==start.x&&p.y!==start.y))edit([...edits,{...current,points:current.mode==='rectangle'?[start,p]:[...current.points,p]}]);gesture.current=undefined;setDraft(undefined);}}
     onPointerCancel={()=>{gesture.current=undefined;setDraft(undefined);}}
     onKeyDown={e=>{if(e.key!=='Enter'||progress)return;e.preventDefault();const x=photo.width/2,y=photo.height/2,r=Math.min(size/2,x/2,y/2);edit([...edits,{mode:'rectangle',size,points:[{x:x-r,y:y-r},{x:x+r,y:y+r}]}]);}}/>
   </div></div>}
  </div>
  {photo && <>
   <div className="photo-controls"><button type="button" disabled={!edits.length||!!progress} onClick={()=>edit(edits.slice(0,-1))}>{t.undo}</button><button type="button" disabled={!edits.length||!!progress} onClick={()=>edit([])}>{t.reset}</button><label>{t.zoom} <output>{zoom}%</output><input type="range" min={100} max={300} step={10} value={zoom} onChange={e=>setZoom(+e.target.value)}/></label></div>
   <details className="photo-options"><summary>{t.moreOptions}</summary><div className="photo-controls"><label htmlFor="mask-mode">{t.maskTool}</label><select id="mask-mode" value={mode} onChange={e=>setMode(e.target.value as MaskEdit['mode'])}><option value="brush">{t.brush}</option><option value="rectangle">{t.rectangle}</option><option value="erase">{t.erase}</option></select><label>{t.brushSize} <output>{size} px</output><input type="range" min={6} max={120} value={size} onChange={e=>setSize(+e.target.value)}/></label></div></details>
  </>}
  {photo && !progress && !edits.length && <p role="status">{output ? 'Only a small spot at the center was repaired. Draw on the photo to replace this preview with your own selection.' : 'Brush over the mark you want to remove, or preview a small repair at the center. Your original stays untouched.'}</p>}
  <div className="photo-action"><button type="button" data-tool-primary data-jtbd-action data-primary disabled={!photo && !progress} onClick={progress?()=>active.current?.abort():edits.length?()=>void run():previewCenter}>{progress?t.cancelRepair:!photo?t.addPhoto:!edits.length?'Preview repair at center':error?t.retryRepair:t.repairPhoto}</button>
   {progress&&<div role="status"><label>{t[progress.stage]} <progress max={progress.total} value={progress.completed}/></label></div>}
   {error&&<p role="alert">{error}</p>}
   {output&&photo&&<div className="photo-result" data-tool-output data-state="result"><div className="photo-controls"><button type="button" aria-pressed={before} onClick={()=>setBefore(true)}>{t.before}</button><button type="button" aria-pressed={!before} onClick={()=>setBefore(false)}>{t.after}</button></div><span>{photo.width} × {photo.height} PNG</span><a className="photo-download" href={output} download={`${photo.file.name.replace(/\.[^.]+$/,'')}-repaired.png`}>{t.downloadPhoto}</a><a href="#batch-repair">Repair more photos in a batch</a></div>}
   {output && photo && !photo.example && <small>How did the repair turn out? <a href="/contact/" target="_blank" rel="noopener noreferrer">Share feedback (opens in a new tab)</a></small>}
  </div>
 </div>;
}
