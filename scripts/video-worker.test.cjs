const test = require('node:test');
const assert = require('node:assert/strict');
const worker = import('../deploy/video-worker.mjs');
const full = () => new Response('0123456789', { headers: { 'Content-Type': 'video/mp4', 'Content-Length': '10', ETag: '"version1"' } });
function request(range, ifRange) {
  return new Request('https://example.com/media/video.mp4', { headers: { ...(range ? { Range: range } : {}), ...(ifRange ? { 'If-Range': ifRange } : {}) } });
}
test('Safari byte probe returns partial MP4 with exact content length', async () => {
  const r = await (await worker).rangeResponse(request('bytes=0-1'), full());
  assert.equal(r.status,206); assert.equal(r.headers.get('Content-Range'),'bytes 0-1/10');
  assert.equal(r.headers.get('Content-Length'),'2'); assert.equal(await r.text(),'01');
});
test('seeking and suffix ranges are supported', async () => {
  for (const [range, expected] of [['bytes=5-','56789'],['bytes=-3','789'],['bytes=8-100','89']]) {
    const r=await (await worker).rangeResponse(request(range),full());
    assert.equal(r.status,206); assert.equal(await r.text(),expected);
  }
});
test('invalid range offsets return 416, unsupported syntax returns full response', async () => {
  for (const range of ['bytes=10-','bytes=5-2','bytes=-0']) {
    const r=await (await worker).rangeResponse(request(range),full());
    assert.equal(r.status,416); assert.equal(r.headers.get('Content-Range'),'bytes */10');
  }
  const r=await (await worker).rangeResponse(request('bytes=0-1,3-4'),full());
  assert.equal(r.status,200); assert.equal(await r.text(),'0123456789');
});
test('an outdated If-Range validator returns the complete current file', async () => {
  const r=await (await worker).rangeResponse(request('bytes=0-1','"old"'),full());
  assert.equal(r.status,200); assert.equal(await r.text(),'0123456789');
});
