import { chapterCounts } from '../data/books';
import { friendlyError, getSupabase } from './supabaseClient';

async function checked(query) {
  const { data, error } = await query;
  if (error) throw friendlyError(error);
  return data;
}

export async function supabaseApi(path, { method = 'GET', body = {} } = {}) {
  const client = getSupabase();
  const { data, error } = await client.auth.getSession();
  if (error || !data.session?.user?.id) throw new Error('Entre na sua conta para continuar.');
  const userId = data.session.user.id;
  if (path === '/progress' && method === 'GET') {
    const result = {};
    // A Bíblia tem mais de mil capítulos; a API limita cada página.
    for (let offset = 0; ; offset += 500) {
      const rows = await checked(client.from('capitulos_lidos').select('livro,capitulo')
        .eq('user_id', userId).order('livro').order('capitulo').range(offset, offset + 499));
      rows.forEach(row => { (result[row.livro] ||= []).push(row.capitulo); });
      if (rows.length < 500) break;
    }
    return result;
  }
  if (path === '/progress/last' && method === 'GET') {
    return checked(client.from('capitulos_lidos').select('livro,capitulo,lido_em').eq('user_id', userId)
      .order('lido_em', { ascending: false, nullsFirst: false }).order('livro')
      .order('capitulo', { ascending: false }).limit(1).maybeSingle());
  }
  if (path === '/progress/chapter' || path === '/progress/book') {
    const total = chapterCounts[body.livro];
    const single = path.endsWith('/chapter');
    if (!total || (single && (!Number.isInteger(body.capitulo) || body.capitulo < 1 || body.capitulo > total))) {
      throw new Error('Livro ou capítulo inválido.');
    }
    if (method === 'DELETE') {
      let query = client.from('capitulos_lidos').delete().eq('user_id', userId).eq('livro', body.livro);
      if (single) query = query.eq('capitulo', body.capitulo);
      await checked(query);
    } else if (method === 'PUT') {
      const chapters = single ? [body.capitulo] : Array.from({ length: total }, (_, i) => i + 1);
      await checked(client.from('capitulos_lidos').upsert(chapters.map(capitulo => ({ user_id: userId, livro: body.livro, capitulo })), {
        onConflict: 'user_id,livro,capitulo', ignoreDuplicates: true,
      }));
    } else throw new Error('Operação inválida.');
    return { ok: true };
  }
  if (path === '/goal') {
    if (method === 'GET') return checked(client.from('metas_leitura').select('escopo,data_alvo').eq('user_id', userId).maybeSingle());
    if (method === 'DELETE') await checked(client.from('metas_leitura').delete().eq('user_id', userId));
    else if (method === 'PUT') {
      if (!['biblia', 'antigo', 'novo'].includes(body.escopo) || !/^\d{4}-\d{2}-\d{2}$/.test(body.data_alvo)) throw new Error('Meta inválida.');
      await checked(client.from('metas_leitura').upsert({ user_id: userId, escopo: body.escopo, data_alvo: body.data_alvo, atualizado_em: new Date().toISOString() }, { onConflict: 'user_id' }));
    } else throw new Error('Operação inválida.');
    return { ok: true };
  }
  throw new Error('Operação indisponível.');
}
