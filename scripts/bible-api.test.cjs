const test = require('node:test');
const assert = require('node:assert/strict');
const modulePromise = import('../deploy/bible-api.mjs');
const key = 'fake-key-only-for-tests';
const catalog = [
  { id:'arc-fixture',abbreviation:'ARC',language:{id:'por'},copyright:'ARC test' },
  { id:'naa-fixture',nameLocal:'Nova Almeida Atualizada',language:{id:'por'},copyright:'NAA test' },
  { id:'nvi-fixture',abbreviation:'NVI',language:{id:'por'} },
];
function fixtureService() {
  const calls=[];
  const fetcher=async(url, options)=>{
    calls.push({url,options});
    return new Response(JSON.stringify(url.includes('/chapters/') || url.includes('/search?') ?
      {data:{content:[],verses:[]},meta:{fumsToken:'track-fixture'}}:{data:catalog}),{headers:{'Content-Type':'application/json'}});
  };
  return { calls, fetcher };
}
test('cache expires, separates translations and search pages, and deduplicates requests',async()=>{
  const {createBibleService}=await modulePromise; const fixture=fixtureService(); let now=0;
  const service=createBibleService(fixture.fetcher,()=>now);
  const url=path=>new URL('https://example.com/api/bible/'+path);
  const chapter=url('chapter?version=naa-fixture&chapter=JHN.3');
  const first=await service.handle(chapter,key);
  await Promise.all([service.handle(chapter,key),service.handle(chapter,key)]);
  assert.equal(fixture.calls.length,2);
  assert.equal(first.meta.fumsToken,'track-fixture');
  await service.handle(url('chapter?version=arc-fixture&chapter=JHN.3'),key);
  assert.equal(fixture.calls.length,3);
  const search=url('search?version=naa-fixture&q=hope');
  await Promise.all([service.handle(search,key),service.handle(search,key)]);
  assert.equal(fixture.calls.length,4);
  await service.handle(url('search?version=naa-fixture&q=hope&offset=20'),key);
  assert.equal(fixture.calls.length,5);
  now=300001; await service.handle(search,key);
  assert.equal(fixture.calls.length,7); // refreshed catalog and expired search
  await service.handle(chapter,key); assert.equal(fixture.calls.length,7);
  now=3600001; await service.handle(chapter,key); assert.equal(fixture.calls.length,9);
  await service.handle(chapter,'different-test-key'); assert.equal(fixture.calls.length,11);
});
test('only enabled NAA/ARC/NTLH from provider catalog appear, with no invented IDs', async()=>{
  const {createBibleService}=await modulePromise;const fixture=fixtureService();
  const service=createBibleService(fixture.fetcher);
  const response=await service.handle(new URL('https://example.com/api/bible/versions'),key);
  assert.deepEqual(response.versions.map(row=>row.code),['NAA','ARC']);
  assert.equal(response.defaultId,'naa-fixture');assert.ok(!JSON.stringify(response).includes(key));
  assert.equal(fixture.calls[0].options.headers['api-key'],key);
});
test('John 3 and esperança use selected provider IDs with attribution and FUMS', async()=>{
  const {createBibleService}=await modulePromise;const fixture=fixtureService();const service=createBibleService(fixture.fetcher);
  const chapter=await service.handle(new URL('https://example.com/api/bible/chapter?version=naa-fixture&chapter=JHN.3'),key);
  assert.equal(chapter.edition.copyright,'NAA test');assert.equal(chapter.meta.fumsToken,'track-fixture');
  await service.handle(new URL('https://example.com/api/bible/search?version=arc-fixture&q=esperan%C3%A7a'),key);
  assert.match(fixture.calls[1].url,/naa-fixture\/chapters\/JHN.3/);
  assert.equal(new URL(fixture.calls[2].url).searchParams.get('query'),'esperança');
  await assert.rejects(service.handle(new URL('https://example.com/api/bible/chapter?version=nvi-fixture&chapter=JHN.3'),key),/habilitada/);
});
test('missing secret and rate limit fail clearly without echoing upstream bodies or secrets',async()=>{
  const {createBibleService,bibleResponse}=await modulePromise;
  const missing=await bibleResponse(new Request('https://example.com/api/bible/versions'),{});
  assert.equal(missing.status,503);assert.equal(missing.headers.get('Cache-Control'),'no-store');
  const service=createBibleService(async()=>new Response(key,{status:429}));
  await assert.rejects(service.handle(new URL('https://example.com/api/bible/versions'),key),error=>error.status===429&&!error.message.includes(key));
});
test('metadata expires after five minutes; chapter content is cached',async()=>{
  const {createBibleService}=await modulePromise;const fixture=fixtureService();let now=0;
  const service=createBibleService(fixture.fetcher,()=>now);const versions=new URL('https://example.com/api/bible/versions');
  await service.handle(versions,key);await service.handle(versions,key);assert.equal(fixture.calls.length,1);
  now=300001;await service.handle(versions,key);assert.equal(fixture.calls.length,2);
  const chapter=new URL('https://example.com/api/bible/chapter?version=naa-fixture&chapter=JHN.3');
  await service.handle(chapter,key);await service.handle(chapter,key);assert.equal(fixture.calls.length,3);
});
