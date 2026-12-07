import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Check, Download, Share } from 'lucide-react';
import { applyPwaUpdate, checkPwaUpdate, installPwa, usePwa } from '../lib/pwa';
import './Pwa.css';
import { PUBLIC_READING_ONLY } from '../lib/appMode';

export default function InstallPage() {
  const { ready, canInstall, installed, online, error, checkingUpdate, updateReady, updateError, checkedUpdate } = usePwa();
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
    <section className="pwa-card" aria-labelledby="pwa-update-title">
      <h2 id="pwa-update-title">Atualização do aplicativo</h2>
      <p>O app verifica novas versões quando você volta para ele. Você também pode verificar agora.</p>
      <button type="button" className="pwa-install-button" disabled={!online || checkingUpdate || !ready} onClick={updateReady ? applyPwaUpdate : checkPwaUpdate}>
        {checkingUpdate ? 'Buscando atualização…' : updateReady ? 'Atualizar agora' : 'Verificar atualização'}
      </button>
      {(updateError || updateReady || (checkedUpdate && !checkingUpdate)) && <p role="status">{updateError ? 'Não foi possível verificar. Confira sua conexão e tente novamente.' : updateReady ? 'Uma nova versão está pronta para instalar.' : 'Nenhuma atualização pendente encontrada.'}</p>}
    </section>
    <section className="pwa-card" aria-labelledby="pwa-offline-title"><h2 id="pwa-offline-title"><BookOpen size={20} strokeWidth={1.5} />Leitura e conexão</h2>
      <p className={ready ? 'pwa-ready' : ''} role="status">{ready ? <><Check size={16} />A estrutura do aplicativo está preparada neste dispositivo.</> : error ? 'Não foi possível preparar o aplicativo. Confira sua conexão e abra novamente.' : online ? 'Preparando os arquivos do aplicativo.' : 'Conecte-se à internet para preparar o aplicativo.'}</p>
      <p>O texto bíblico e a pesquisa agora são consultados na API.Bible e precisam de internet. Nenhuma edição é baixada para leitura offline nesta integração.</p>
      <p>{PUBLIC_READING_ONLY ? 'Contas e sincronização não estão habilitadas neste modo.' : 'Login, redefinição de senha, progresso e metas também precisam de internet. Marcações offline não ficam em fila para sincronização.'}</p>
      <p className="pwa-note">As marcações já salvas no banco são preservadas ao trocar de tradução.</p>
    </section>
    <Link className="pwa-read-link" to="/leitura">Explorar a Bíblia<ArrowRight size={16} /></Link>
  </div></main>;
}
