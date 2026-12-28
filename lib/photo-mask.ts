export type Point = { x: number; y: number };
export type MaskEdit = { mode: 'brush' | 'rectangle' | 'erase'; points: Point[]; size: number };

// Both the preview and the worker selection use the same source-pixel geometry.
export function paintMask(ctx: CanvasRenderingContext2D, edits: readonly MaskEdit[], width: number, height: number) {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const { mode, points, size } of edits) {
    const start = points[0];
    if (!start) continue;
    const end = points[points.length - 1];
    ctx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
    if (mode === 'rectangle') {
      ctx.fillRect(Math.min(start.x, end.x), Math.min(start.y, end.y), Math.max(1, Math.abs(end.x - start.x)), Math.max(1, Math.abs(end.y - start.y)));
      continue;
    }
    ctx.beginPath();
    ctx.arc(start.x, start.y, size / 2, 0, 2 * Math.PI);
    ctx.fill();
    if (points.length > 1) {
      ctx.lineWidth = size;
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function selectionBytes(edits: readonly MaskEdit[], width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('canvas');
  const mask = new Uint8Array(width * height);
  let selected = 0;
  try {
    paintMask(ctx, edits, width, height);
    const tileRows = 128;
    for (let y = 0; y < height; y += tileRows) {
      const tile = ctx.getImageData(0, y, width, Math.min(tileRows, height - y)).data;
      for (let pixel = 0; pixel < tile.length / 4; pixel++) {
        if (tile[pixel * 4 + 3] < 128) continue;
        mask[y * width + pixel] = 255;
        selected++;
      }
    }
    return { mask, selected };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
