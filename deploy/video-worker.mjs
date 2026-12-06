import { bibleResponse } from './bible-api.mjs';
// Safari requests byte ranges when playing MP4. Static Assets ignores Range.
export async function rangeResponse(request, response) {
  const headers = new Headers(response.headers);
  headers.set('Accept-Ranges', 'bytes');
  if (request.method === 'HEAD') return new Response(null, { status: response.status, headers });
  const range = request.headers.get('Range');
  const ifRange = request.headers.get('If-Range');
  if (!range || response.status !== 200 || (ifRange &&
      ifRange !== headers.get('ETag') && ifRange !== headers.get('Last-Modified'))) {
    return new Response(response.body, { status: response.status, headers });
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  // Servers may ignore unsupported multi-range or malformed requests.
  if (!match || (!match[1] && !match[2])) return new Response(response.body, { status: 200, headers });
  const bytes = await response.arrayBuffer();
  const length = bytes.byteLength;
  const start = match[1] ? Number(match[1]) : Math.max(0, length - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), length - 1) : length - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= length || end < start) {
    headers.set('Content-Range', `bytes */${length}`);
    headers.set('Content-Length', '0');
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${length}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(bytes.slice(start, end + 1), { status: 206, headers });
}

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname.startsWith('/api/bible/')) return bibleResponse(request, env);
    if (!new URL(request.url).pathname.endsWith('.mp4') || !['GET', 'HEAD'].includes(request.method)) {
      return env.ASSETS.fetch(request);
    }
    if (request.method === 'GET' && !request.headers.has('If-Range')) {
      const cached = await caches.default.match(request);
      if (cached) return cached;
    }
    const headers = new Headers(request.headers);
    headers.delete('Range');
    headers.delete('If-Range');
    const fullRequest = new Request(request, { headers });
    const response = await env.ASSETS.fetch(fullRequest);
    if (request.method === 'GET' && response.status === 200) {
      ctx.waitUntil(caches.default.put(new Request(request.url), response.clone()));
    }
    return rangeResponse(request, response);
  },
};
