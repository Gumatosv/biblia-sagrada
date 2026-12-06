import { Link } from 'react-router-dom';
import { BookOpen, ArrowRight } from 'lucide-react';
import './Pwa.css';

export default function PublicReadingPage() {
  return <main className="pwa-page"><div className="pwa-shell"><section className="pwa-card" style={{ marginTop: 30 }}>
    <h1 className="font-serif text-4xl mb-5">Leitura disponível para você</h1>
    <p>Esta primeira versão oferece a Bíblia, a busca e a leitura offline. Contas, progresso e metas ainda não estão disponíveis nesta versão pública.</p>
    <p>Você pode começar a ler sem criar uma conta.</p>
    <Link className="pwa-read-link" to="/leitura"><BookOpen size={17} />Explorar a Bíblia<ArrowRight size={16} /></Link>
  </section></div></main>;
}
