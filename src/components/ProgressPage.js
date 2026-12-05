import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Check, CheckCheck, ChevronDown, LockKeyhole } from 'lucide-react';
import { getAllReadChapters, markBookAsRead, markBookAsUnread, markChapterAsRead, markChapterAsUnread } from '../lib/readingProgress';
import { oldTestament, newTestament, chapterCounts } from '../data/books';
import { useAuth } from '../context/AuthContext';
import ReadingGoalCard from './ReadingGoalCard';
import './ProgressPage.css';

function totalsFor(categories, data) {
  return Object.values(categories).flat().reduce((result, book) => ({
    total: result.total + chapterCounts[book], read: result.read + (data[book]?.length || 0),
  }), { total: 0, read: 0 });
}

function BookProgress({ book, chapters, busy, onChapter, onBook }) {
  const total = chapterCounts[book];
  const read = new Set(chapters);
  const complete = read.size === total;
  return (
    <details className="progress-book">
      <summary><span className={`progress-book-indicator ${complete ? 'complete' : ''}`}>{complete ? <Check size={14} /> : <BookOpen size={14} />}</span><span className="progress-book-name">{book}</span><span className="progress-book-count">{read.size} / {total}</span><progress className="progress-track" value={read.size} max={total} aria-label={`Progresso de ${book}`} /><ChevronDown size={15} /></summary>
      <div className="progress-book-content" aria-busy={busy}>
        <div className="progress-book-actions"><p>Selecione os capítulos que você já leu.</p><button type="button" className="progress-secondary" disabled={busy} onClick={() => onBook(book, complete, total)}><CheckCheck size={15} />{busy ? 'Salvando…' : complete ? 'Desmarcar livro' : 'Marcar livro inteiro'}</button></div>
        <div className="progress-chapters" role="group" aria-label={`Capítulos de ${book}`}>
          {Array.from({ length: total }, (_, index) => index + 1).map(chapter => (
            <button type="button" key={chapter} disabled={busy} aria-pressed={read.has(chapter)}
              aria-label={`${book}, capítulo ${chapter}, ${read.has(chapter) ? 'lido' : 'não lido'}`}
              onClick={() => onChapter(book, chapter, read.has(chapter))}>{chapter}{read.has(chapter) && <Check size={10} aria-hidden="true" />}</button>
          ))}
        </div>
      </div>
    </details>
  );
}

function TestamentSection({ title, categories, data, busyBooks, onChapter, onBook }) {
  const [openCategory, setOpenCategory] = useState(null);
  const sectionId = useId();
  const totals = totalsFor(categories, data);
  const percent = Math.round(totals.read / totals.total * 100);
  return (
    <details className="progress-testament progress-panel">
      <summary><span className="progress-testament-heading"><strong>{title}</strong><span>{totals.read} de {totals.total} capítulos lidos</span></span><span className="progress-testament-percent">{percent}%</span><ChevronDown size={18} /><progress className="progress-track" value={totals.read} max={totals.total} aria-label={`Progresso do ${title}`} /></summary>
      <div className="progress-testament-content">
        {Object.entries(categories).map(([category, books], index) => {
          const open = openCategory === category;
          const panelId = `${sectionId}-category-${index}`;
          return (
            <section className="progress-category" key={category}>
              <h3><button type="button" className="progress-category-toggle" aria-expanded={open}
                aria-controls={panelId} onClick={() => setOpenCategory(open ? null : category)}>
                <span>{category}</span><ChevronDown size={16} aria-hidden="true" />
              </button></h3>
              <div id={panelId} hidden={!open}>
                {open && books.map(book => <BookProgress key={book} book={book} chapters={data[book] || []} busy={busyBooks.has(book)} onChapter={onChapter} onBook={onBook} />)}
              </div>
            </section>
          );
        })}
      </div>
    </details>
  );
}

export default function ProgressPage() {
  const { session, refreshLastRead } = useAuth();
  const [readData, setReadData] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [retry, setRetry] = useState(0);
  const [busyBooks, setBusyBooks] = useState(new Set());
  const userIdRef = useRef(null);
  const locks = useRef(new Set());

  useEffect(() => {
    let active = true;
    userIdRef.current = session?.user.id || null;
    locks.current = new Set(); setBusyBooks(new Set()); setReadData({}); setLoadError(''); setSaveError('');
    if (!session) { setLoading(false); return; }
    setLoading(true);
    getAllReadChapters(session.user.id).then(data => { if (active) setReadData(data); })
      .catch(() => { if (active) setLoadError('Não foi possível carregar suas leituras. Seu progresso continua salvo.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; userIdRef.current = null; };
  }, [session, retry]);

  async function updateBook(book, next, operation) {
    if (!session || locks.current.has(book)) return;
    const userId = session.user.id;
    const previous = readData[book] || [];
    locks.current.add(book); setBusyBooks(new Set(locks.current)); setSaveError('');
    setReadData(data => ({ ...data, [book]: next }));
    try {
      const ok = await operation(userId);
      if (userIdRef.current !== userId) return;
      if (!ok) {
        setReadData(data => ({ ...data, [book]: previous }));
        setSaveError(`Não foi possível salvar a alteração em ${book}. Tente novamente.`);
      } else refreshLastRead();
    } finally {
      if (userIdRef.current === userId) { locks.current.delete(book); setBusyBooks(new Set(locks.current)); }
    }
  }

  function toggleChapter(book, chapter, wasRead) {
    const chapters = readData[book] || [];
    return updateBook(book, wasRead ? chapters.filter(value => value !== chapter) : [...new Set([...chapters, chapter])],
      userId => wasRead ? markChapterAsUnread(userId, book, chapter) : markChapterAsRead(userId, book, chapter));
  }
  function toggleBook(book, complete, total) {
    return updateBook(book, complete ? [] : Array.from({ length: total }, (_, index) => index + 1),
      userId => complete ? markBookAsUnread(userId, book) : markBookAsRead(userId, book, total));
  }

  const oldTotals = totalsFor(oldTestament, readData);
  const newTotals = totalsFor(newTestament, readData);
  const total = oldTotals.total + newTotals.total;
  const read = oldTotals.read + newTotals.read;
  const percent = Math.round(read / total * 100);
  const circumference = 2 * Math.PI * 54;
  function completedIn(categories) {
    const books = Object.values(categories).flat();
    return { total: books.length, read: books.filter(book => {
      const chapters = new Set(readData[book] || []);
      return Array.from({ length: chapterCounts[book] }, (_, index) => index + 1).every(chapter => chapters.has(chapter));
    }).length };
  }
  const oldBooks = completedIn(oldTestament);
  const newBooks = completedIn(newTestament);
  const goalTotals = { biblia: { total, read }, antigo: oldTotals, novo: newTotals };

  return (
    <main className="progress-page">
      <div className="progress-shell">
        <Link to="/" className="progress-back"><ArrowLeft size={15} />Início</Link>
        <header className="progress-heading"><h1>Seu progresso</h1><Link className="progress-secondary" to="/leitura">Continuar lendo<ArrowRight size={15} /></Link></header>
        {session === undefined || (session && loading) ? <div className="progress-panel progress-loading" role="status">Carregando sua jornada…</div> : !session ? (
          <div className="progress-panel progress-guest"><LockKeyhole size={28} strokeWidth={1.3} /><h2>Sua jornada começa aqui</h2><p>Entre na sua conta para salvar as leituras e criar sua meta.</p><Link className="progress-primary" to="/login">Entrar na minha conta<ArrowRight size={16} /></Link></div>
        ) : loadError ? <div className="progress-panel progress-loading"><p className="progress-error" role="alert">{loadError}</p><button className="progress-secondary" onClick={() => setRetry(value => value + 1)}>Tentar novamente</button></div> : (
          <>
            <div className="progress-dashboard">
              <section className="progress-overview progress-panel" aria-labelledby="overview-title">
                <div className="progress-visual-summary">
                  <div className="progress-ring" role="img" aria-label={`${percent}% da Bíblia lida, ${read} de ${total} capítulos`}>
                    <svg viewBox="0 0 128 128" aria-hidden="true">
                      <circle className="progress-ring-background" cx="64" cy="64" r="54" />
                      <circle className="progress-ring-fill" cx="64" cy="64" r="54" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - read / total)} />
                    </svg>
                    <div aria-hidden="true"><strong>{percent}<span>%</span></strong><span>concluído</span></div>
                  </div>
                  <div className="progress-summary-content">
                    <h2 id="overview-title">Bíblia inteira</h2>
                    <p className="progress-summary-count">{read.toLocaleString('pt-BR')} de {total.toLocaleString('pt-BR')} capítulos lidos</p>
                    <dl className="progress-book-totals">
                      <div><dt>Livros concluídos</dt><dd>{oldBooks.read + newBooks.read}<span> / {oldBooks.total + newBooks.total}</span></dd></div>
                      <div><dt>Antigo Testamento</dt><dd>{oldBooks.read}<span> / {oldBooks.total}</span></dd></div>
                      <div><dt>Novo Testamento</dt><dd>{newBooks.read}<span> / {newBooks.total}</span></dd></div>
                    </dl>
                  </div>
                </div>
              </section>
              <ReadingGoalCard key={session.user.id} userId={session.user.id} totals={goalTotals} />
            </div>
            <section className="progress-reading" aria-labelledby="reading-title"><div className="progress-section-heading"><h2 id="reading-title">Suas leituras</h2></div>
              {saveError && <p className="progress-error" role="alert">{saveError}</p>}
              <div className="progress-testaments">
                <TestamentSection key={`old-${session.user.id}`} title="Antigo Testamento" categories={oldTestament} data={readData} busyBooks={busyBooks} onChapter={toggleChapter} onBook={toggleBook} />
                <TestamentSection key={`new-${session.user.id}`} title="Novo Testamento" categories={newTestament} data={readData} busyBooks={busyBooks} onChapter={toggleChapter} onBook={toggleBook} />
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
