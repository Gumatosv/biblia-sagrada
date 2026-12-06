import { PUBLIC_READING_ONLY, USE_SUPABASE } from './appMode';

export async function api(path, { method = 'GET', body } = {}) {
  if (PUBLIC_READING_ONLY) throw new Error('Contas e sincronização ainda não estão disponíveis nesta versão pública.');
  if (navigator.onLine === false) throw new Error('Você está sem conexão. Conecte-se à internet para entrar ou salvar alterações.');
  if (USE_SUPABASE) {
    const { supabaseApi } = await import('./supabaseApi');
    return supabaseApi(path, { method, body });
  }
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method, credentials: 'same-origin',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch { throw new Error('Falha ao conectar ao servidor. Tente novamente.'); }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('Resposta inválida da API. Verifique se o servidor está iniciado.');
  }
  if (!response.ok) throw new Error(data?.message || 'Falha ao concluir a chamada ao servidor.');
  return data;
}
