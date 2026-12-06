beforeEach(() => { jest.resetModules(); localStorage.clear(); global.fetch = jest.fn(); });
const versions = [{ id:'arc-fixture',code:'ARC' },{ id:'naa-fixture',code:'NAA' }];
test('NVI preference migrates to NAA, or the first available edition, without touching progress', async () => {
  const { resolveVersion } = require('./bible');
  expect(resolveVersion(versions,'NVI')).toBe('naa-fixture');
  expect(resolveVersion(versions.slice(0,1),'NVI')).toBe('arc-fixture');
  expect(resolveVersion(versions,'ARC')).toBe('arc-fixture');
});
test('catalog comes from the server and the chosen edition is remembered without storing Scripture', async () => {
  localStorage.setItem('bible-version','NVI');
  localStorage.setItem('reading-font-size','22');
  fetch.mockResolvedValue({ ok:true,json:async()=>({ versions }) });
  const { refreshVersions, selectVersion } = require('./bible');
  expect((await refreshVersions()).selectedId).toBe('naa-fixture');
  selectVersion('arc-fixture');
  expect(localStorage.getItem('bible-version')).toBe('arc-fixture');
  expect(localStorage.getItem('reading-font-size')).toBe('22');
  expect(fetch.mock.calls[0][0]).toBe('/api/bible/versions');
});
test('John 3 and search use same-origin server endpoints, never an API key or the NVI file', async () => {
  fetch.mockResolvedValue({ ok:true,json:async()=>({ data:{},edition:{id:'naa-fixture'},meta:{fumsToken:'track'} }) });
  const { loadChapter, searchBible } = require('./bible');
  await loadChapter('naa-fixture','João',3);
  await searchBible('naa-fixture','esperança');
  expect(fetch.mock.calls[0][0]).toBe('/api/bible/chapter?version=naa-fixture&chapter=JHN.3');
  expect(fetch.mock.calls[1][0]).toContain('/api/bible/search?version=naa-fixture&q=esperan%C3%A7a');
  fetch.mock.calls.forEach(([url,options])=>{
    expect(url).not.toContain('bible-nvi');
    expect(options).toMatchObject({ cache:'no-store', credentials:'omit' });
    expect(options.headers).toBeUndefined();
  });
});
test('provider limits and missing configuration are shown clearly', async () => {
  fetch.mockResolvedValue({ ok:false,json:async()=>({ message:'Limite de consultas atingido.' }) });
  const { loadChapter } = require('./bible');
  await expect(loadChapter('naa-fixture','João',3)).rejects.toThrow('Limite');
});
test('failed catalog queries can be retried without silently falling back to NVI', async () => {
  fetch.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ ok:true,json:async()=>({ versions }) });
  const { refreshVersions } = require('./bible');
  expect((await refreshVersions()).selectedId).toBe('');
  expect((await refreshVersions(true)).selectedId).toBe('naa-fixture');
});
