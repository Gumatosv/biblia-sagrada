import { applyPwaUpdate, usePwa } from '../lib/pwa';
import './Pwa.css';
import { PUBLIC_READING_ONLY } from '../lib/appMode';

export default function PwaStatus() {
  const { online, ready, updateReady } = usePwa();
  if (!online) return <div className="pwa-status" role="status">{ready ? PUBLIC_READING_ONLY ? 'Sem conexão. Você pode continuar lendo a Bíblia offline.' : 'Sem conexão. Você pode continuar lendo. Entre na internet para salvar o progresso e as metas.' : 'Sem conexão. Abra o Bibliavida com internet para preparar a leitura offline.'}</div>;
  if (updateReady) return <div className="pwa-status" role="status"><span>Uma nova versão do Bibliavida está disponível.</span><button type="button" onClick={applyPwaUpdate}>Atualizar</button></div>;
  return null;
}
