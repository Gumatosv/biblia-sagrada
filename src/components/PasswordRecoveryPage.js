import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, KeyRound, Mail } from 'lucide-react';
import { auth } from '../lib/auth';
import { USE_SUPABASE } from '../lib/appMode';
import './PasswordRecoveryPage.css';

function Layout({ children }) {
  return <main className="recovery-page"><section className="recovery-card">{children}</section></main>;
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  async function submit(event) {
    event.preventDefault(); setLoading(true); setError('');
    try {
      const result = await auth.requestPasswordReset(email.trim());
      if (result.error) setError(result.error.message);
      else setSent(true);
    } finally { setLoading(false); }
  }
  return <Layout>
    <Link className="recovery-back" to="/login"><ArrowLeft size={15} />Voltar ao login</Link>
    <span className="recovery-icon"><Mail size={24} strokeWidth={1.5} /></span>
    <h1>{sent ? 'Confira seu e-mail' : 'Esqueceu sua senha?'}</h1>
    {sent ? <div role="status"><p className="recovery-description">Se este e-mail estiver cadastrado, você receberá um link para escolher uma nova senha.</p><p className="recovery-note">{USE_SUPABASE ? 'Use o link mais recente recebido. Confira também a pasta de spam.' : 'O link vale por 30 minutos. Confira também a pasta de spam.'}</p><button type="button" className="recovery-text-button" onClick={() => { setSent(false); setError(''); }}>Informar outro e-mail</button></div> :
      <form onSubmit={submit}>
        <p className="recovery-description">Informe o e-mail da sua conta para receber um link de redefinição.</p>
        <label htmlFor="recovery-email">E-mail da conta</label>
        <input id="recovery-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} placeholder="seuemail@exemplo.com" disabled={loading} />
        {error && <p className="recovery-error" role="alert">{error}</p>}
        <button className="recovery-submit" type="submit" disabled={loading || !email.trim()}>{loading ? 'Solicitando…' : 'Enviar link de redefinição'}<ArrowRight size={16} /></button>
      </form>}
  </Layout>;
}

export function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [token] = useState(() => new URLSearchParams(location.hash.replace(/^#/, '')).get('token') || '');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [cloudSession, setCloudSession] = useState(false);
  const [checking, setChecking] = useState(Boolean(USE_SUPABASE));
  useEffect(() => {
    if (!USE_SUPABASE) return;
    let active = true;
    auth.getSession().then(({ data }) => {
      if (active) { setCloudSession(Boolean(data?.session)); setChecking(false); }
    });
    const { data } = auth.onAuthStateChange((_event, session) => {
      if (active) { setCloudSession(Boolean(session)); setChecking(false); }
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  const valid = USE_SUPABASE ? cloudSession : /^[a-f0-9]{64}$/.test(token);

  async function submit(event) {
    event.preventDefault(); setError('');
    if (password !== confirmation) { setError('As senhas não coincidem. Confira os dois campos.'); return; }
    if (password.length < 8 || password.length > 128) { setError('Use uma senha com 8 a 128 caracteres.'); return; }
    setLoading(true);
    try {
      const result = await auth.resetPassword(token, password);
      if (result.error) { setError(result.error.message); return; }
      setSuccess(true); setPassword(''); setConfirmation('');
      navigate('/redefinir-senha', { replace: true });
    } finally { setLoading(false); }
  }

  return <Layout>
    <Link className="recovery-back" to="/login"><ArrowLeft size={15} />Voltar ao login</Link>
    <span className="recovery-icon">{success ? <Check size={24} /> : <KeyRound size={24} strokeWidth={1.5} />}</span>
    <h1>{success ? 'Senha atualizada' : 'Redefinir senha'}</h1>
    {success ? <div role="status"><p className="recovery-description">Sua nova senha está pronta. Entre novamente para continuar sua leitura.</p><Link className="recovery-submit" to="/login">Ir para o login<ArrowRight size={16} /></Link></div> : checking ? <p role="status">Verificando link…</p> : !valid ?
      <><p className="recovery-error" role="alert">Abra o link recebido por e-mail ou solicite um novo para redefinir sua senha.</p><Link className="recovery-submit" to="/esqueci-senha">Solicitar novo link<ArrowRight size={16} /></Link></> :
      <form onSubmit={submit}>
        <p className="recovery-description">Escolha uma nova senha. Seus capítulos lidos e suas metas serão mantidos.</p>
        <label htmlFor="new-password">Nova senha</label>
        <div className="recovery-password"><input id="new-password" type={visible ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={128} required value={password} disabled={loading} onChange={event => setPassword(event.target.value)} aria-describedby="password-hint" /><button type="button" aria-label={visible ? 'Ocultar senhas' : 'Mostrar senhas'} aria-pressed={visible} onClick={() => setVisible(value => !value)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
        <p id="password-hint" className="recovery-note">Use pelo menos 8 caracteres.</p>
        <label htmlFor="confirm-password">Confirmar nova senha</label>
        <input id="confirm-password" type={visible ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={128} required value={confirmation} disabled={loading} onChange={event => setConfirmation(event.target.value)} />
        {error && <div className="recovery-error" role="alert"><p>{error}</p><Link to="/esqueci-senha">Solicitar outro link</Link></div>}
        <button className="recovery-submit" type="submit" disabled={loading || !password || !confirmation}>{loading ? 'Salvando…' : 'Salvar nova senha'}<ArrowRight size={16} /></button>
      </form>}
  </Layout>;
}
