// From repository root: npm run build && node tests/single-photo.mjs
// Requires local Playwright with Chromium (Link runner), Node 22 and project dependencies.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname } from 'node:path';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import sharp from 'sharp';
const { chromium } = createRequire(import.meta.url)('playwright');
const sha = data => createHash('sha256').update(data).digest('hex');
await mkdir('.cache', {recursive:true});
const dir = await mkdtemp('.cache/single-photo-');
console.log('Evidence:', dir);
const marked = `${dir}/marked.png`, replacement = `${dir}/second.png`;
// An original landscape with a high-contrast 400 x 16 mark over clear sky.
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="1600">
 <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#387da5"/><stop offset="1" stop-color="#ffe6bb"/></linearGradient></defs>
 <rect width="2400" height="1600" fill="url(#sky)"/><circle cx="1800" cy="390" r="170" fill="#ffefc4"/>
 <path fill="#467478" d="M0 1120L550 690L1260 1210L2070 740L2400 1010V1600H0Z"/>
 <path fill="#183f48" d="M0 900Q900 1530 2400 1090V1600H0Z"/>
 <rect x="1000" y="792" width="400" height="16" fill="#ff0055"/></svg>`)).png().toFile(marked);
await sharp({create:{width:1280,height:960,channels:3,background:'#85b996'}}).png().toFile(replacement);
const mime = {'.js':'text/javascript','.css':'text/css','.html':'text/html','.wasm':'application/wasm','.png':'image/png','.woff2':'font/woff2','.txt':'text/plain'};
const server = createServer(async (req,res) => {
 try {
  const path = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const file = resolve('dist','.'+path+(path.endsWith('/')?'index.html':''));
  assert(file.startsWith(resolve('dist')+'/'));
  const bytes = await readFile(file);
  res.writeHead(200,{'Content-Type':mime[extname(file)] || 'application/octet-stream'}).end(bytes);
 } catch { res.writeHead(404).end(); }
});
async function decode(file) {
 const bytes = await readFile(file);
 const {format,width,height} = await sharp(bytes).metadata();
 const pixels = await sharp(bytes).ensureAlpha().raw().toBuffer();
 return {pixels, info:{format,width,height,bytes:bytes.length,sha256:sha(bytes),rgba:sha(pixels)}};
}
const input = await decode(marked), second = await decode(replacement);
async function exercise(browser, viewport, origin) {
 const base = `${dir}/${viewport.width}`;
 const page = await browser.newPage({viewport,acceptDownloads:true});
 page.setDefaultTimeout(15000);
 const errors = [];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>new URL(route.request().url()).origin===origin ? route.continue() : route.abort());
 const editor = page.locator('[data-tool-id="single-photo"]');
 const canvas = editor.locator('canvas[data-mask-canvas]');
 const link = editor.locator('a[download]');
 const button = name => editor.getByRole('button',{name,exact:true});
 const shot = label => editor.screenshot({path:`${base}-${label}.png`});
 async function choose(name,file) {
  const picker = page.waitForEvent('filechooser');
  await button(name).click();
  await (await picker).setFiles(file);
 }
 // Read the actual displayed image at native resolution, independent of the download link.
 async function view(label,width=2400) {
  const image = editor.getByRole('img',{name:label,exact:true});
  await image.waitFor();
  await page.waitForFunction(w=>document.querySelector('.photo-plane img')?.naturalWidth===w,width);
  return image.evaluate(async img=>{
   await img.decode();
   const c = document.createElement('canvas');
   c.width=img.naturalWidth; c.height=img.naturalHeight;
   const ctx=c.getContext('2d'); ctx.drawImage(img,0,0);
   const data=ctx.getImageData(0,0,c.width,c.height).data;
   return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
  });
 }
 try {
  await page.goto(origin);
  await choose('Choose photo',marked);
  assert.equal(await view('Original'),input.info.rgba);
  await shot('loaded');
  await canvas.evaluate(c=>c.scrollIntoView({block:'center',behavior:'instant'}));
  const box=await canvas.boundingBox();
  const y=box.y+box.height/2;
  await page.mouse.move(box.x+box.width*0.4,y);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*0.6,y,{steps:32});
  await page.mouse.up();
  await button('Repair photo').waitFor();
  const alpha = () => canvas.evaluate(c=>c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3]);
  await shot('mask');
  const maskAlpha=await alpha(); assert(maskAlpha>0);
  const start=Date.now();
  await button('Repair photo').click();
  await link.waitFor({timeout:60000});
  const repairMs=Date.now()-start;
  const repaired=await view('Repaired');
  assert.notEqual(repaired,input.info.rgba);
  assert.equal(await alpha(),0);
  await shot('result');
  const views=[];
  for(const label of ['Original','Repaired','Original']) {
   await button(label).click();
   const rgba=await view(label);
   assert.equal(rgba,label==='Original'?input.info.rgba:repaired);
   assert.equal(await button(label).getAttribute('aria-pressed'),'true');
   views.push({label,rgba});
   await shot(`${views.length}-${label}`);
  }
  const event=page.waitForEvent('download');
  await link.click();
  const download=await event;
  const filename=download.suggestedFilename();
  assert.equal(filename,'marked-repaired.png');
  const file=`${base}-${filename}`;
  await download.saveAs(file);
  const output=await decode(file);
  const {format,width,height,rgba}=output.info;
  assert.deepEqual([format,width,height,rgba],['png',2400,1600,repaired]);
  let changedMark=0, changedOutsideStroke=0;
  for(let i=0;i<input.pixels.length;i+=4) {
   if(input.pixels.readUInt32LE(i)===output.pixels.readUInt32LE(i)) continue;
   const x=i/4%width, y=Math.floor(i/4/width);
   if(x>=1000 && x<1400 && y>=792 && y<808) changedMark++;
   if(x<930 || x>=1470 || y<770 || y>=830) changedOutsideStroke++;
  }
  assert(changedMark>6000,`Only ${changedMark}/6400 mark pixels changed`);
  assert.equal(changedOutsideStroke,0);
  await choose('Replace photo',replacement);
  assert.equal(await view('Original',1280),second.info.rgba);
  await shot('replacement');
  const remainingDownloads=await link.count();
  assert.equal(remainingDownloads,0);
  assert.equal(await editor.locator('[data-tool-output]').count(),0);
  assert.equal(await alpha(),0);
  assert.deepEqual(errors,[]);
  return {viewport,maskAlpha,repairMs,views,filename,download:output.info,changedMark,changedOutsideStroke,remainingDownloads};
 } catch(error) {
  await page.screenshot({path:`${base}-failure.png`}).catch(()=>{});
  throw error;
 } finally { await page.close(); }
}
server.listen(0,'127.0.0.1');
await once(server,'listening');
let browser;
try {
 browser=await chromium.launch();
 const report={chromium:browser.version(),input:input.info,second:second.info,runs:[]};
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]) {
  const run=await exercise(browser,viewport,`http://127.0.0.1:${server.address().port}`);
  report.runs.push(run); console.log(run);
 }
 await writeFile(`${dir}/report.json`,JSON.stringify(report,null,2)+'\n');
} finally { await browser?.close(); server.close(); }
