import { createClient } from '@supabase/supabase-js';

let client;
export function getSupabase() {
  if (!client) {
    const url = process.env.REACT_APP_SUPABASE_URL;
    const key = process.env.REACT_APP_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error('Configure a URL e a chave publicável do Supabase.');
    if (!key.startsWith('sb_publishable_')) throw new Error('Use somente uma chave publicável no aplicativo.');
    client = createClient(url, key);
  }
  return client;
}

export function requireConnection() {
  if (navigator.onLine === false) throw new Error('Você está sem conexão. Conecte-se à internet para salvar alterações.');
}

export function friendlyError(error) {
  const messages = {
    invalid_credentials: 'E-mail ou senha incorretos.',
    email_not_confirmed: 'Confirme seu e-mail antes de entrar.',
    over_email_send_rate_limit: 'Aguarde alguns minutos antes de solicitar outro e-mail.',
    over_request_rate_limit: 'Muitas tentativas. Aguarde alguns minutos.',
    user_already_exists: 'Não foi possível concluir o cadastro. Tente entrar ou recuperar a senha.',
  };
  return new Error(messages[error?.code] || 'Não foi possível concluir a solicitação. Confira sua conexão e tente novamente.');
}
