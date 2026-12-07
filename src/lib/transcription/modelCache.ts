// Downloads a large model file with progress, and keeps it in the browser's Cache Storage so it is
// fetched only once. Downloads start only when the person asks. No personal data is sent: it is a
// plain file request.

export type DownloadProgress = { loaded: number; total: number | null };

export type FetchLike = (url: string, init?: { signal?: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  body: ReadableStream<Uint8Array> | null;
  arrayBuffer(): Promise<ArrayBuffer>;
}>;

export type CacheLike = {
  match(url: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | undefined>;
  put(url: string, response: Response): Promise<void>;
  delete(url: string): Promise<boolean>;
};

export const MODEL_CACHE_NAME = "pehchaan-models-v1";

/** Read a response body chunk by chunk, reporting progress. Honours cancellation. */
export async function downloadWithProgress(
  url: string,
  fetchImpl: FetchLike,
  onProgress: (p: DownloadProgress) => void,
  signal?: AbortSignal,
  expectedBytes?: number,
): Promise<Uint8Array> {
  const res = await fetchImpl(url, { signal });
  if (!res.ok) throw new Error(`Download failed (${res.status}).`);
  const header = Number(res.headers.get("content-length"));
  const total = Number.isFinite(header) && header > 0 ? header : (expectedBytes ?? null);
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    onProgress({ loaded: buf.byteLength, total: total ?? buf.byteLength });
    return buf;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  try {
    for (;;) {
      if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      onProgress({ loaded, total });
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(loaded);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}

/** The model bytes from the cache, or downloaded (and then cached when the browser allows it). */
export async function getModelBytes(opts: {
  url: string;
  fetchImpl: FetchLike;
  cache: CacheLike | null;
  onProgress: (p: DownloadProgress) => void;
  signal?: AbortSignal;
  expectedBytes?: number;
}): Promise<{ bytes: Uint8Array; fromCache: boolean }> {
  const { url, cache } = opts;
  if (cache) {
    try {
      const hit = await cache.match(url);
      if (hit) {
        const bytes = new Uint8Array(await hit.arrayBuffer());
        if (!opts.expectedBytes || bytes.byteLength === opts.expectedBytes) return { bytes, fromCache: true };
        await cache.delete(url); // incomplete or stale copy
      }
    } catch {
      // Cache unavailable: just download.
    }
  }
  const bytes = await downloadWithProgress(url, opts.fetchImpl, opts.onProgress, opts.signal, opts.expectedBytes);
  if (cache) {
    try {
      await cache.put(url, new Response(bytes.slice().buffer as ArrayBuffer));
    } catch {
      // Storage full or blocked: the model still works for this session.
    }
  }
  return { bytes, fromCache: false };
}

export function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}
