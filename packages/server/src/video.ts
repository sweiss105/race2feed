/**
 * The event planner explainer video, served with byte ranges.
 *
 * Workers static assets answer a `Range` request with the whole file (200), and Safari will not
 * play a video that way, so this one path runs the Worker first (`run_worker_first`) and cuts the
 * range out of the asset here. The page that plays it is the static `/explainer/`.
 */
export const EXPLAINER_VIDEO = '/explainer/PRC-Race2Feed-Event-Planner-Guide.mp4';

type Range = { start: number; end: number } | 'unsatisfiable' | null;

/**
 * One `bytes=` range of a file of `size` bytes, clamped to the file; null when the whole file
 * should be sent instead (no header, several ranges, another unit, or a malformed range).
 */
export function parseRange(header: string | null, size: number): Range {
  const m = header ? /^bytes=(\d*)-(\d*)$/.exec(header.trim()) : null;
  if (!m) return null;
  const [, first, last] = m;
  if (first === '' && last === '') return null;
  if (first === '') {
    const suffix = Number(last);
    return suffix === 0 || size === 0 ? 'unsatisfiable' : { start: Math.max(0, size - suffix), end: size - 1 };
  }
  const start = Number(first);
  if (last !== '' && Number(last) < start) return null;
  if (start >= size) return 'unsatisfiable';
  return { start, end: last === '' ? size - 1 : Math.min(Number(last), size - 1) };
}

/** Bytes `start` to `end` (inclusive) of `body`; stops reading the asset once `end` has passed. */
function slice(body: ReadableStream<Uint8Array>, start: number, end: number): ReadableStream<Uint8Array> {
  const reader = body.getReader();
  let at = 0;
  return new ReadableStream<Uint8Array>({
    async pull(out) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return out.close();
        const from = at;
        at += value.byteLength;
        if (at <= start) continue;
        out.enqueue(value.subarray(Math.max(0, start - from), Math.min(value.byteLength, end + 1 - from)));
        if (at > end) {
          out.close();
          await reader.cancel();
        }
        return;
      }
    },
    cancel: (reason) => reader.cancel(reason),
  });
}

/** File sizes by ETag: the assets binding may stream without a Content-Length. */
const sizes = new Map<string, number>();

/** The asset's size: its Content-Length, else the remembered size for its ETag, else counted once. */
async function sizeOf(asset: Response, fetchAgain: () => Promise<Response>): Promise<number | null> {
  const length = asset.headers.get('content-length');
  if (length !== null) return Number(length);
  const etag = asset.headers.get('etag');
  if (etag === null) return null;
  let size = sizes.get(etag);
  if (size === undefined) {
    const again = await fetchAgain();
    if (again.headers.get('etag') !== etag || !again.body) return null;
    size = 0;
    for await (const chunk of again.body) size += chunk.byteLength;
    sizes.set(etag, size);
  }
  return size;
}

/** The video for a GET or HEAD, whole or one byte range. */
export async function serveVideo(request: Request, assets: Fetcher): Promise<Response> {
  const headers = new Headers(request.headers);
  headers.delete('range');
  const fetchAsset = (method = request.method) => assets.fetch(new Request(request, { headers, method }));
  const asset = await fetchAsset();
  if (asset.status !== 200) return asset;
  const size = await sizeOf(asset, () => fetchAsset('GET'));
  if (size === null || !Number.isSafeInteger(size)) return asset;

  const out = new Headers(asset.headers);
  out.set('accept-ranges', 'bytes');
  const ifRange = request.headers.get('if-range');
  const range = ifRange && ifRange !== asset.headers.get('etag') ? null : parseRange(request.headers.get('range'), size);
  if (range === null) {
    out.set('content-length', String(size));
    return new Response(asset.body, { status: 200, headers: out });
  }

  if (range === 'unsatisfiable') {
    await asset.body?.cancel();
    out.set('content-range', `bytes */${size}`);
    out.delete('content-length');
    return new Response(null, { status: 416, headers: out });
  }
  const length = range.end - range.start + 1;
  out.set('content-range', `bytes ${range.start}-${range.end}/${size}`);
  out.set('content-length', String(length));
  if (!asset.body) return new Response(null, { status: 206, headers: out }); // HEAD

  // FixedLengthStream makes the response carry a real Content-Length.
  const fixed = new FixedLengthStream(length);
  void slice(asset.body, range.start, range.end).pipeTo(fixed.writable).catch(() => {});
  return new Response(fixed.readable, { status: 206, headers: out });
}
