import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Check, Download, Share } from 'lucide-react';
import { installPwa, usePwa } from '../lib/pwa';
import './Pwa.css';
import { PUBLIC_READING_ONLY } from '../lib/appMode';

export default function InstallPage() {
  const { ready, canInstall, installed, online, error } = usePwa();
  const [promptError, setPromptError] = useState(false);
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  async function install() {
    setPromptError(false);
    try { await installPwa(); } catch { setPromptError(true); }
  }
  return <main className="pwa-page"><div className="pwa-shell">
    <Link className="pwa-back" to="/"><ArrowLeft size={15} />Início</Link>
    <div className="pwa-intro"><img src="/icon-192.png" alt="" width="72" height="72" /><h1>Bibliavida sempre por perto</h1><p>Adicione à tela inicial e abra sua leitura com um toque.</p></div>
    <section className="pwa-card" aria-labelledby="pwa-install-title">
      <h2 id="pwa-install-title">{installed ? 'Você já está usando o aplicativo' : 'Instalar no seu dispositivo'}</h2>
      {installed ? <p className="pwa-ready"><Check size={17} />Bibliavida aberto em uma janela própria.</p> : <>
        {canInstall && !isIos && <button type="button" className="pwa-install-button" onClick={install}><Download size={17} />Instalar Bibliavida</button>}
        {isIos ? <><p>No iPhone ou iPad, abra este endereço no Safari:</p><ol><li>Toque no menu ou em <strong>Compartilhar <Share size={14} /></strong>.</li><li>Escolha <strong>Adicionar à Tela de Início</strong>.</li><li>Se aparecer, mantenha <strong>Abrir como App</strong> ativado e toque em <strong>Adicionar</strong>.</li></ol></> : <p>Você também pode abrir o menu do navegador e procurar <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>. A opção depende do navegador e do dispositivo.</p>}
        {promptError && <p role="alert">Não foi possível abrir a instalação. Tente pelo menu do navegador.</p>}
      </>}
    </section>
    <section className="pwa-card" aria-labelledby="pwa-offline-title"><h2 id="pwa-offline-title"><BookOpen size={20} strokeWidth={1.5} />Leitura sem internet</h2>
      <p className={ready ? 'pwa-ready' : ''} role="status">{ready ? <><Check size={16} />A Bíblia está preparada para leitura offline neste dispositivo.</> : error ? 'Não foi possível preparar a leitura offline. Confira sua conexão e abra o aplicativo novamente.' : process.env.NODE_ENV !== 'production' ? 'O modo offline pode ser testado na versão PWA de prévia. No site publicado, os arquivos são preparados automaticamente.' : online ? 'Preparando os arquivos de leitura. Mantenha esta página aberta com internet por alguns instantes.' : 'Conecte-se à internet para preparar os arquivos de leitura.'}</p>
      <p>{PUBLIC_READING_ONLY ? 'Depois de preparados, os livros, capítulos e a busca podem ser abertos sem conexão. Contas, progresso e metas ainda não fazem parte desta primeira versão pública.' : 'Depois de preparados, os livros, capítulos e a busca podem ser abertos sem conexão. Login, redefinição de senha, progresso e metas precisam de internet. Marcações offline não ficam em fila para sincronização.'}</p>
      <p className="pwa-note">O primeiro preparo baixa cerca de 4 MB da Bíblia. Se você limpar os dados do navegador, precisará preparar a leitura novamente.</p>
    </section>
    <Link className="pwa-read-link" to="/leitura">Explorar a Bíblia<ArrowRight size={16} /></Link>
  </div></main>;
}
