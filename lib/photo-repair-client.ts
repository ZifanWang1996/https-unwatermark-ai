export type RepairResult = { blob: Blob; width: number; height: number };
export type RepairProgress = { stage: 'decode' | 'repair' | 'encode'; completed: number; total: number };

type WorkerMessage = ({ type: 'result' } & RepairResult) | ({ type: 'progress' } & RepairProgress) | { type: 'error'; code: string };

/** A fresh worker per job lets cancellation stop even synchronous WASM work. */
export function repairPhoto(file: File, mask: Uint8Array<ArrayBuffer>, width: number, height: number, signal: AbortSignal, onProgress: (progress: RepairProgress) => void): Promise<RepairResult> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return; }
    const worker = new Worker('/repair-worker.js');
    const cleanup = () => {
      signal.removeEventListener('abort', abort);
      worker.terminate();
    };
    const fail = (reason: unknown) => { cleanup(); reject(reason); };
    const abort = () => fail(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    worker.onerror = () => fail(new Error('engine'));
    worker.onmessageerror = () => fail(new Error('engine'));
    worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
      if (data.type === 'progress') onProgress(data);
      else if (data.type === 'error') fail(new Error(data.code));
      else if (data.type === 'result') {
        cleanup();
        resolve({ blob: data.blob, width: data.width, height: data.height });
      }
    };
    try {
      worker.postMessage({ id: 1, file, mask: mask.buffer, width, height }, [mask.buffer]);
    } catch (error) {
      fail(error);
    }
  });
}
