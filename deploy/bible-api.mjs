import schema from '../src/data/apiBible.json' with { type: 'json' };

const BASE = 'https://rest.api.bible/v1';
const normalize = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export class BibleError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function enabledEditions(rows) {
  return schema.editions.flatMap(edition => {
    const match = rows.filter(row => row.language?.id === 'por' && (!row.type || row.type === 'text') &&
      /^[a-zA-Z0-9-]+$/.test(row.id) &&
      [row.abbreviation, row.abbreviationLocal, row.name, row.nameLocal].some(value =>
        [edition.code, ...edition.names].map(normalize).includes(normalize(value))))
      .sort((a, b) => a.id.localeCompare(b.id))[0];
    return match ? [{ id: match.id, code: edition.code, name: match.nameLocal || match.name || edition.names[0], copyright: match.copyright || '' }] : [];
  });
}

export function createBibleService(fetcher = fetch, clock = Date.now) {
  let catalog;
  let pending;
  let contentKey;
  const contentCache = new Map();
  const contentPending = new Map();
  async function upstream(key, path, params = {}) {
    if (!key) throw new BibleError(503, 'A leitura está aguardando a configuração da API.Bible no servidor.');
    let response;
    try {
      response = await fetcher(`${BASE}${path}?${new URLSearchParams(params)}`, {
        headers: { 'api-key': key, Accept: 'application/json' }, redirect: 'manual', signal: AbortSignal.timeout(10000),
      });
    } catch { throw new BibleError(503, 'API.Bible indisponível no momento. Tente novamente em instantes.'); }
    if (response.status === 429) throw new BibleError(429, 'O limite de consultas da API.Bible foi atingido. Aguarde e tente novamente.');
    if ([401,403].includes(response.status)) throw new BibleError(503, 'A API.Bible não autorizou esta edição. Verifique a chave e as edições liberadas no servidor.');
    if (response.status === 404) throw new BibleError(404, 'Esta passagem não está disponível na edição selecionada.');
    if (!response.ok) {
      console.warn('API.Bible upstream HTTP status', response.status);
      throw new BibleError(503, 'API.Bible indisponível no momento. Tente novamente em instantes.');
    }
    try {
      const body = await response.json();
      if (body.data == null) throw new Error();
      return body;
    } catch { throw new BibleError(502, 'A API.Bible retornou uma resposta inválida. Tente novamente.'); }
  }
  async function versions(key) {
    if (!key) return upstream(key, '/bibles');
    if (catalog?.key === key && catalog.expires > clock()) return catalog.rows;
    if (pending?.key === key) return pending.promise;
    const promise = (async () => {
      const response = await upstream(key, '/bibles', { language: 'por', 'include-full-details': 'true' });
      if (!Array.isArray(response.data)) throw new BibleError(502, 'Catálogo da API.Bible inválido.');
      const rows = enabledEditions(response.data);
      catalog = { key, rows, expires: clock() + 300000 }; // Only metadata; five minutes.
      return rows;
    })();
    pending = { key, promise };
    try { return await promise; } finally { if (pending?.promise === promise) pending = null; }
  }
  async function handle(url, key) {
    if (!['/api/bible/chapter', '/api/bible/search'].includes(url.pathname) || !key) return load(url, key);
    if (contentKey !== key) { contentCache.clear(); contentPending.clear(); contentKey = key; }
    const identity = JSON.stringify([url.pathname, url.searchParams.get('version'),
      url.pathname.endsWith('/chapter') ? url.searchParams.get('chapter') :
        [(url.searchParams.get('q') || '').trim(), url.searchParams.get('offset') || '0']]);
    for (const [id, entry] of contentCache) if (entry.expires <= clock()) contentCache.delete(id);
    if (contentCache.has(identity)) {
      const entry = contentCache.get(identity);
      contentCache.delete(identity); contentCache.set(identity, entry);
      return entry.result;
    }
    if (contentPending.has(identity)) return contentPending.get(identity);
    const promise = (async () => {
      const result = await load(url, key);
      const size = new TextEncoder().encode(JSON.stringify(result)).byteLength;
      if (contentKey === key && size <= 512 * 1024) {
        contentCache.set(identity, { result, size, expires: clock() + (url.pathname.endsWith('/chapter') ? 3600000 : 300000) });
        while (contentCache.size > 64 || [...contentCache.values()].reduce((total, entry) => total + entry.size, 0) > 8 * 1024 * 1024) {
          contentCache.delete(contentCache.keys().next().value);
        }
      }
      return result;
    })();
    contentPending.set(identity, promise);
    try { return await promise; }
    finally { if (contentPending.get(identity) === promise) contentPending.delete(identity); }
  }
  async function load(url, key) {
    const rows = await versions(key);
    if (url.pathname === '/api/bible/versions') return { versions: rows, defaultId: rows[0]?.id || null };
    const edition = rows.find(row => row.id === url.searchParams.get('version'));
    if (!edition) throw new BibleError(400, 'Selecione uma edição habilitada da Bíblia.');
    let result;
    if (url.pathname === '/api/bible/chapter') {
      const chapter = url.searchParams.get('chapter') || '';
      const [bookId, number] = chapter.split('.');
      const book = Object.values(schema.books).find(item => item.id === bookId);
      if (!book || chapter !== `${bookId}.${Number(number)}` || !Number.isInteger(Number(number)) || Number(number) < 1 || Number(number) > book.chapters) {
        throw new BibleError(400, 'Livro ou capítulo inválido.');
      }
      result = await upstream(key, `/bibles/${edition.id}/chapters/${chapter}`, {
        'content-type': 'json', 'include-notes': 'false', 'include-titles': 'false',
        'include-chapter-numbers': 'false', 'include-verse-numbers': 'true',
      });
    } else if (url.pathname === '/api/bible/search') {
      const query = (url.searchParams.get('q') || '').trim();
      const rawOffset = url.searchParams.get('offset') || '0';
      if (!query || query.length > 200 || !/^\d+$/.test(rawOffset) || Number(rawOffset) > 10000) throw new BibleError(400, 'Informe uma busca válida com até 200 caracteres.');
      result = await upstream(key, `/bibles/${edition.id}/search`, { query, limit: '20', offset: rawOffset, sort: 'relevance' });
    } else throw new BibleError(404, 'Rota bíblica não encontrada.');
    if ((url.pathname.endsWith('/chapter') && !Array.isArray(result.data?.content)) ||
        (url.pathname.endsWith('/search') && !Array.isArray(result.data?.verses) && !Array.isArray(result.data?.passages))) {
      throw new BibleError(502, 'A API.Bible retornou um formato de conteúdo inválido. Tente novamente.');
    }
    if (typeof result.meta?.fumsToken !== 'string' || !result.meta.fumsToken) throw new BibleError(502, 'A API.Bible não retornou os dados de uso necessários. Tente novamente.');
    let copyright = result.data.copyright || edition.copyright;
    if (!copyright) {
      const details = await upstream(key, `/bibles/${edition.id}`);
      copyright = details.data.copyright;
      if (copyright) edition.copyright = copyright;
    }
    if (!copyright) throw new BibleError(502, 'Os créditos desta edição estão temporariamente indisponíveis.');
    return { data: result.data, meta: { fumsToken: result.meta.fumsToken }, edition: { ...edition, copyright } };
  }
  return { handle };
}

const service = createBibleService();
export async function bibleResponse(request, env) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (request.method !== 'GET') return new Response(JSON.stringify({ message: 'Método não permitido.' }), { status:405, headers });
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin) return new Response(JSON.stringify({ message: 'Origem não permitida.' }), { status:403, headers });
  try { return new Response(JSON.stringify(await service.handle(url, env.API_BIBLE_KEY)), { headers }); }
  catch (error) {
    return new Response(JSON.stringify({ message: error instanceof BibleError ? error.message : 'Não foi possível consultar a API.Bible.' }), {
      status: error instanceof BibleError ? error.status : 503, headers,
    });
  }
}
