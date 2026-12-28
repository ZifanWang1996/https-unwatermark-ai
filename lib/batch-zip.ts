// Store already-compressed PNGs without copying a whole batch into a JS buffer.
export async function makeBatchZip(files: Blob[]) {
  const chunks: BlobPart[] = [], central: Uint8Array<ArrayBuffer>[] = [];
  const table = Uint32Array.from({ length: 256 }, (_, i) => {
    for (let bit = 0; bit < 8; bit++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0);
    return i;
  });
  let offset = 0, directorySize = 0;
  for (const [index, blob] of files.entries()) {
    const name = new TextEncoder().encode(`photo-${index + 1}-repaired.png`);
    const local = new Uint8Array(30 + name.length), entry = new Uint8Array(46 + name.length);
    if (offset + local.length + blob.size > 0xffffffff) throw Error('This batch is too large for one ZIP. Choose fewer photos.');
    let crc = 0xffffffff;
    const stream = blob.stream().getReader();
    try {
      for (;;) {
        const { value, done } = await stream.read();
        if (done) break;
        for (const byte of value) crc = (crc >>> 8) ^ table[(crc ^ byte) & 255];
      }
    } finally { stream.releaseLock(); }
    const l = new DataView(local.buffer), c = new DataView(entry.buffer);
    l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(12, 33, true);
    l.setUint32(14, crc ^ 0xffffffff, true); l.setUint32(18, blob.size, true); l.setUint32(22, blob.size, true);
    l.setUint16(26, name.length, true); local.set(name, 30);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); entry.set(local.subarray(4, 28), 6);
    c.setUint32(42, offset, true); entry.set(name, 46);
    central.push(entry); directorySize += entry.length;
    chunks.push(local, blob); offset += local.length + blob.size;
  }
  if (offset + directorySize + 22 > 0xffffffff) throw Error('This batch is too large for one ZIP. Choose fewer photos.');
  const end = new Uint8Array(22), view = new DataView(end.buffer);
  view.setUint32(0, 0x06054b50, true); view.setUint16(8, files.length, true); view.setUint16(10, files.length, true);
  view.setUint32(12, directorySize, true); view.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, end], { type: 'application/zip' });
}
