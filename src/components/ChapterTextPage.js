import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Check, Minus, Plus } from 'lucide-react';
import { chapterCounts } from '../data/books';
import { loadChapter, useBibleVersion } from '../lib/bible';
import BibleVersionPicker from './BibleVersionPicker';
import ScriptureContent from './ScriptureContent';
import { isChapterRead, markChapterAsRead, markChapterAsUnread } from '../lib/readingProgress';
import { useAuth } from '../context/AuthContext';
import './ChapterTextPage.css';
import { PUBLIC_READING_ONLY } from '../lib/appMode';
import { useCommentary } from '../lib/commentaries';

const FONT_SIZES = [18, 20, 22, 24, 26];

function ChapterReader({ book, chapter }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const targetVerse = Number(searchParams.get('v'));
  const { session, refreshLastRead } = useAuth();
  const selection = useBibleVersion();
  const { selectedId, loading: versionsLoading } = selection;
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [isRead, setIsRead] = useState(false);
  const [checkingRead, setCheckingRead] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progressError, setProgressError] = useState('');
  const [readRetry, setReadRetry] = useState(0);
  const [fontSize, setFontSize] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('reading-font-size'));
      return FONT_SIZES.includes(saved) ? saved : 20;
    } catch { return 20; }
  });
  const activeUser = useRef(session?.user.id);
  const mounted = useRef(true);
  const savingLock = useRef(false);
  activeUser.current = session?.user.id;
  const currentChapter = Number(chapter);
  const commentary = useCommentary(book, currentChapter, searchParams.get('comentario'));
  const totalChapters = Object.hasOwn(chapterCounts, book) ? chapterCounts[book] : 0;
  const valid = totalChapters > 0 && /^\d+$/.test(chapter) && Number.isInteger(currentChapter) && currentChapter >= 1 && currentChapter <= totalChapters;
  const bookPath = `/leitura/${encodeURIComponent(book)}`;

  useEffect(() => {
    mounted.current = true;
    window.scrollTo({ top: 0, behavior: 'auto' });
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true); setError(''); setResponse(null);
    if (!valid) { setError('Livro ou capítulo não encontrado.'); setLoading(false); return; }
    if (!selectedId) { setLoading(versionsLoading); return; }
    loadChapter(selectedId, book, currentChapter, { signal: controller.signal }).then(data => {
      if (!Array.isArray(data?.data?.content)) throw new Error('Texto desta edição indisponível. Tente novamente.');
      if (active) setResponse(data);
    }).catch(error => { if (active && error.name !== 'AbortError') setError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [book, currentChapter, valid, retry, selectedId, versionsLoading]);

  useEffect(() => {
    let active = true;
    setIsRead(false); setProgressError(''); setCheckingRead(false);
    if (!session || !valid) return;
    setCheckingRead(true);
    isChapterRead(session.user.id, book, currentChapter)
      .then(value => { if (active) setIsRead(value); })
      .catch(() => { if (active) setProgressError('Não foi possível consultar sua leitura.'); })
      .finally(() => { if (active) setCheckingRead(false); });
    return () => { active = false; };
  }, [session, book, currentChapter, valid, readRetry]);

  async function toggleRead() {
    if (!session) { navigate('/login'); return; }
    if (savingLock.current || checkingRead) return;
    const userId = session.user.id;
    savingLock.current = true; setSaving(true); setProgressError('');
    try {
      const success = isRead ? await markChapterAsUnread(userId, book, currentChapter) : await markChapterAsRead(userId, book, currentChapter);
      if (!mounted.current || activeUser.current !== userId) return;
      if (success) { setIsRead(!isRead); refreshLastRead(); }
      else setProgressError('Não foi possível salvar sua leitura. Tente novamente.');
    } finally {
      savingLock.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  function resizeFont(direction) {
    const next = FONT_SIZES[Math.max(0, Math.min(FONT_SIZES.length - 1, FONT_SIZES.indexOf(fontSize) + direction))];
    setFontSize(next);
    try { localStorage.setItem('reading-font-size', String(next)); } catch { /* Reading stays available without storage. */ }
  }
  function goToChapter(number) { navigate(`${bookPath}/${number}`); }

  return (
    <main className="reader-page">
      <div className="reader-shell">
        <Link className="reader-back" to={totalChapters ? bookPath : '/leitura'}><ArrowLeft size={15} />{totalChapters ? 'Todos os capítulos' : 'Escolher um livro'}</Link>
        <header className="reader-header">
          <div><p className="reader-eyebrow">BÍBLIA SAGRADA{selection.edition ? ` · ${selection.edition.code}` : ''}</p><h1>{valid ? <>{book}<span> {currentChapter}</span></> : 'Leitura'}</h1></div>
          {!PUBLIC_READING_ONLY && valid && response && !loading && !error && <button type="button" className="reader-read-button" aria-pressed={isRead}
            disabled={saving || checkingRead || session === undefined || Boolean(progressError)} onClick={toggleRead}>
            <Check size={16} />{saving ? 'Salvando…' : checkingRead ? 'Verificando…' : isRead ? 'Capítulo lido' : 'Marcar como lido'}
          </button>}
        </header>
        <BibleVersionPicker selection={selection} id="reader-version" />
        <div className="commentary-selection">
          <BibleVersionPicker selection={commentary} id="reader-commentary" label="Comentário bíblico" />
          {commentary.contentLoading && <p className="commentary-status" role="status">Carregando comentário…</p>}
          {commentary.contentError && <p className="commentary-status" role="status">{commentary.contentError}<button type="button" onClick={commentary.retry}>Tentar novamente</button></p>}
        </div>
        {valid && <div className="reader-toolbar">
          <nav className="reader-chapter-control" aria-label="Navegação entre capítulos">
            <button type="button" aria-label="Capítulo anterior" disabled={currentChapter === 1} onClick={() => goToChapter(currentChapter - 1)}><ChevronLeft size={18} /></button>
            <label className="sr-only" htmlFor="reader-chapter">Ir para capítulo</label>
            <select id="reader-chapter" value={currentChapter} onChange={event => goToChapter(Number(event.target.value))}>
              {Array.from({ length: totalChapters }, (_, index) => index + 1).map(number => <option key={number} value={number}>Capítulo {number}</option>)}
            </select>
            <span className="reader-chapter-total">de {totalChapters}</span>
            <button type="button" aria-label="Próximo capítulo" disabled={currentChapter === totalChapters} onClick={() => goToChapter(currentChapter + 1)}><ChevronRight size={18} /></button>
          </nav>
          <div className="reader-font-control" role="group" aria-label="Tamanho do texto">
            <button type="button" aria-label="Diminuir texto" disabled={fontSize === FONT_SIZES[0]} onClick={() => resizeFont(-1)}><Minus size={14} /></button>
            <span aria-hidden="true">Aa</span>
            <button type="button" aria-label="Aumentar texto" disabled={fontSize === FONT_SIZES[FONT_SIZES.length - 1]} onClick={() => resizeFont(1)}><Plus size={14} /></button>
          </div>
        </div>}
        {progressError && <div className="reader-message" role="alert"><p>{progressError}</p><button type="button" onClick={() => setReadRetry(value => value + 1)}>Tentar novamente</button></div>}
        {loading ? <p className="reader-loading" role="status">Carregando capítulo…</p> : error ? <div className="reader-message" role="alert"><p>{error}</p>{valid && <button onClick={() => setRetry(value => value + 1)}>Tentar novamente</button>}</div> : response && response.edition.id === selectedId ? (
          <>
            <ScriptureContent response={response} targetVerse={targetVerse} label={`${book}, capítulo ${currentChapter}`} fontSize={fontSize} commentary={commentary.document} book={book} />
            <nav className="reader-bottom-nav" aria-label="Continuar leitura">
              <button type="button" disabled={currentChapter === 1} onClick={() => goToChapter(currentChapter - 1)}><ChevronLeft size={17} /><span>Anterior</span></button>
              <Link to={bookPath}>{currentChapter} / {totalChapters}</Link>
              <button type="button" disabled={currentChapter === totalChapters} onClick={() => goToChapter(currentChapter + 1)}><span>Próximo</span><ChevronRight size={17} /></button>
            </nav>
          </>
        ) : null}
      </div>
    </main>
  );
}

export default function ChapterTextPage() {
  const { book, chapter } = useParams();
  return <ChapterReader key={`${book}/${chapter}`} book={book} chapter={chapter} />;
}
