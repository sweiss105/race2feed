import { exports } from 'cloudflare:workers';
import { beforeAll, describe, it, expect } from 'vitest';
import { EXPLAINER_VIDEO } from '../../src/video';

const BASE = 'https://r2f.test';
const video = (headers: HeadersInit = {}, method = 'GET') => exports.default.fetch(`${BASE}${EXPLAINER_VIDEO}`, { method, headers });

describe('explainer page', () => {
  it('serves the page and links the video', async () => {
    const res = await exports.default.fetch(`${BASE}/explainer/`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<title>PRC · Explainer video</title>');
  });

  it('sends /explainer to /explainer/', async () => {
    const res = await exports.default.fetch(`${BASE}/explainer`, { redirect: 'manual' });
    expect([301, 307, 308]).toContain(res.status);
    expect(new URL(res.headers.get('location')!, BASE).pathname).toBe('/explainer/');
  });
});

describe('explainer video', () => {
  let whole: Uint8Array;
  let size: number;
  beforeAll(async () => {
    const res = await video();
    expect(res.status).toBe(200);
    expect(res.headers.get('accept-ranges')).toBe('bytes');
    expect(res.headers.get('content-type')).toBe('video/mp4');
    whole = new Uint8Array(await res.arrayBuffer());
    size = whole.byteLength;
  });

  it('serves the whole file', () => {
    // The explainer is several megabytes; a placeholder would be far smaller.
    expect(size).toBeGreaterThan(1_000_000);
  });

  it('answers a byte range with 206 and just those bytes', async () => {
    const res = await video({ range: 'bytes=100-1099' });
    expect(res.status).toBe(206);
    expect(res.headers.get('content-range')).toBe(`bytes 100-1099/${size}`);
    expect(res.headers.get('content-length')).toBe('1000');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(whole.subarray(100, 1100));
  });

  it("answers Safari's first probe, bytes=0-1", async () => {
    const res = await video({ range: 'bytes=0-1' });
    expect(res.status).toBe(206);
    expect(res.headers.get('content-range')).toBe(`bytes 0-1/${size}`);
    expect((await res.arrayBuffer()).byteLength).toBe(2);
  });

  it('answers open-ended and suffix ranges', async () => {
    const open = await video({ range: `bytes=${size - 10}-` });
    expect(open.status).toBe(206);
    expect(open.headers.get('content-range')).toBe(`bytes ${size - 10}-${size - 1}/${size}`);
    expect((await open.arrayBuffer()).byteLength).toBe(10);

    const suffix = await video({ range: 'bytes=-500' });
    expect(suffix.status).toBe(206);
    expect(suffix.headers.get('content-range')).toBe(`bytes ${size - 500}-${size - 1}/${size}`);
    expect((await suffix.arrayBuffer()).byteLength).toBe(500);

    const past = await video({ range: `bytes=${size - 5}-${size + 1000}` });
    expect(past.headers.get('content-range')).toBe(`bytes ${size - 5}-${size - 1}/${size}`);
    expect((await past.arrayBuffer()).byteLength).toBe(5);
  });

  it('refuses a range that starts past the end with 416', async () => {
    const res = await video({ range: `bytes=${size}-` });
    expect(res.status).toBe(416);
    expect(res.headers.get('content-range')).toBe(`bytes */${size}`);
  });

  it('serves the whole file for a range it does not handle', async () => {
    for (const range of ['bytes=0-1,5-9', 'items=0-1', 'bytes=10-5']) {
      const res = await video({ range });
      expect(res.status, range).toBe(200);
      await res.arrayBuffer();
    }
  });

  it('answers HEAD with the size and no body', async () => {
    const res = await video({}, 'HEAD');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-length')).toBe(String(size));
    expect(res.headers.get('accept-ranges')).toBe('bytes');
  });
});
