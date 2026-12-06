import { applyPwaUpdate, usePwa } from '../lib/pwa';
import './Pwa.css';

export default function PwaStatus() {
  const { online, updateReady } = usePwa();
  if (!online) return <div className="pwa-status" role="status">Sem conexão. Entre na internet para consultar a Bíblia, pesquisar e salvar o progresso e as metas.</div>;
  if (updateReady) return <div className="pwa-status" role="status"><span>Uma nova versão do Bibliavida está disponível.</span><button type="button" onClick={applyPwaUpdate}>Atualizar</button></div>;
  return null;
}
