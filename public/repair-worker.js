/* Local-only photo repair. The editor transfers a single-byte mask in source coordinates. */
let runtime;
function engine() {
  if (!runtime) {
    runtime = (async () => {
      importScripts('/runtime/telea/opencv.js');
      return self.createTelea({ locateFile: file => `/runtime/telea/${file}` });
    })();
  }
  return runtime;
}

const support = 12;
function repair(cv, pixels, mask, width, height) {
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      if (!mask[i]) continue;
      left = Math.min(left, x); top = Math.min(top, y);
      right = Math.max(right, x); bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) throw new Error('empty-mask');
  left = Math.max(0, left - support); top = Math.max(0, top - support);
  right = Math.min(width - 1, right + support); bottom = Math.min(height - 1, bottom + support);
  const cols = right - left + 1, rows = bottom - top + 1;
  const count = rows * cols;
  let src = 0, roiMask = 0, result = 0;
  try {
    src = cv._malloc(count * 3);
    roiMask = cv._malloc(count);
    result = cv._malloc(count * 3);
    if (!src || !roiMask || !result) throw new Error('repair');
    const rgb = cv.HEAPU8.subarray(src, src + count * 3);
    const selection = cv.HEAPU8.subarray(roiMask, roiMask + count);
    let known = 0;
    for (let y = 0, i = 0; y < rows; y++) {
      for (let x = 0, j = (top + y) * width + left; x < cols; x++, i++, j++) {
        rgb[i * 3] = pixels[j * 4];
        rgb[i * 3 + 1] = pixels[j * 4 + 1];
        rgb[i * 3 + 2] = pixels[j * 4 + 2];
        selection[i] = mask[j] ? 255 : 0;
        if (!mask[j]) known++;
      }
    }
    if (!known) throw new Error('no-context');
    if (!cv._telea(src, roiMask, result, cols, rows)) throw new Error('repair');
    const patched = cv.HEAPU8.subarray(result, result + count * 3);
    for (let y = 0, i = 0; y < rows; y++) {
      for (let x = 0, j = (top + y) * width + left; x < cols; x++, i++, j++) {
        if (!mask[j]) continue;
        pixels[j * 4] = patched[i * 3];
        pixels[j * 4 + 1] = patched[i * 3 + 1];
        pixels[j * 4 + 2] = patched[i * 3 + 2];
      }
    }
  } finally {
    cv._free(result); cv._free(roiMask); cv._free(src);
  }
}

self.onmessage = async ({ data }) => {
  const { id, file, mask: selection, width, height } = data;
  const send = (type, extra = {}) => self.postMessage({ id, type, ...extra });
  if (data.type === 'warm') {
    try { await engine(); send('ready'); } catch { send('error', { code: 'engine' }); }
    return;
  }
  let bitmap;
  try {
    const loading = engine();
    // Attach a rejection handler immediately, even if image decoding fails first.
    loading.catch(() => {});
    send('progress', { stage: 'decode', completed: 0, total: 3 });
    try { bitmap = await createImageBitmap(file); } catch { throw new Error('decode'); }
    if (bitmap.width !== width || bitmap.height !== height || selection.byteLength !== width * height) {
      throw new Error('dimensions');
    }
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' });
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close(); bitmap = undefined;
    const cv = await loading.catch(() => { throw new Error('engine'); });
    send('progress', { stage: 'repair', completed: 1, total: 3 });
    const frame = ctx.getImageData(0, 0, width, height);
    repair(cv, frame.data, new Uint8Array(selection), width, height);
    ctx.putImageData(frame, 0, 0);
    send('progress', { stage: 'encode', completed: 2, total: 3 });
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    send('result', { blob, width, height });
  } catch (error) {
    const code = error?.message;
    send('error', { code: ['decode', 'dimensions', 'empty-mask', 'no-context', 'engine'].includes(code) ? code : 'repair' });
  } finally {
    bitmap?.close();
  }
};
