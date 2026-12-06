import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { bookNamesById, searchBible, useBibleVersion } from '../lib/bible';
import SearchBar from './SearchBar';
import BibleVersionPicker from './BibleVersionPicker';
import { BibleCredits, copyrightText, useScriptureTracking } from './ScriptureContent';
import { useTheme } from '../context/ThemeContext';

export default function SearchResultsPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const selection = useBibleVersion();
  const query = (params.get('q') || '').trim();
  const offset = Math.max(0, Number(params.get('offset')) || 0);
  const { selectedId } = selection;
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setResponse(null); setError(''); setLoading(false);
    if (!query || !selectedId) return;
    setLoading(true);
    searchBible(selectedId, query, offset, { signal: controller.signal }).then(data => {
      if (active) setResponse(data);
    }).catch(error => { if (active && error.name !== 'AbortError') setError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [query, offset, selectedId, retry]);

  const current = response?.edition?.id === selectedId ? response : null;
  const verses = current?.data?.verses || [];
  const results = verses.length ? verses : current?.data?.passages || [];
  useScriptureTracking(results.length ? current?.meta?.fumsToken : null);

  function openResult(item) {
    const chapterId = item.chapterId || item.chapterIds?.[0] || item.id?.split('.').slice(0,2).join('.');
    const [id, chapter] = (chapterId || '').split('.');
    const book = bookNamesById[id];
    if (!book || !Number(chapter)) return;
    const verse = parseInt(item.id?.split('.')[2], 10);
    navigate(`/leitura/${encodeURIComponent(book)}/${chapter}${verse ? `?v=${verse}` : ''}`);
  }
  const backgroundStyle = { backgroundImage: theme === 'dark'
    ? 'linear-gradient(135deg, #000000 0%, #0a1128 45%, #001233 100%)'
    : 'linear-gradient(135deg, #fdfaf3 0%, #f7efdf 50%, #f5ead6 100%)' };

  return <main className="min-h-screen w-full p-6 sm:p-10" style={backgroundStyle}><div className="max-w-3xl mx-auto">
    <button onClick={() => navigate('/')} className="text-stone-500 dark:text-white/50 text-sm mb-6">← Voltar</button>
    <h1 className="font-serif text-3xl sm:text-4xl text-stone-900 dark:text-white mb-6">{query ? `Resultados para “${query}”` : 'Pesquisar na Bíblia'}</h1>
    <BibleVersionPicker selection={selection} id="search-version" />
    <SearchBar onSearch={term => setParams({ q: term })} initialQuery={query} />
    <div className="mt-10 space-y-4">
      {loading && <p role="status" className="text-stone-500 dark:text-white/60">Buscando na edição selecionada…</p>}
      {error && <div role="alert" className="text-red-600 dark:text-red-400"><p>{error}</p><button type="button" onClick={() => setRetry(value => value+1)}>Tentar novamente</button></div>}
      {!query && <p className="text-stone-500 dark:text-white/60">Digite uma palavra ou referência e toque em Buscar.</p>}
      {current && !loading && results.length === 0 && <p className="text-stone-500 dark:text-white/60">Nenhum versículo encontrado nesta edição.</p>}
      {results.map(item => <button key={item.id} type="button" onClick={() => openResult(item)} className="block w-full text-left rounded-2xl border border-stone-300 dark:border-white/10 bg-white/60 dark:bg-white/5 px-5 py-4 hover:border-amber-400">
        <p className="text-amber-700 dark:text-amber-200 text-sm font-medium mb-1">{item.reference}</p>
        <p className="text-stone-700 dark:text-white/80 text-sm leading-relaxed">{item.text || copyrightText(item.content)}</p>
      </button>)}
      {current && !loading && <nav aria-label="Páginas da pesquisa" className="flex gap-4 text-stone-700 dark:text-white/80">
        <button disabled={offset === 0} onClick={() => setParams({ q:query, offset:String(Math.max(0,offset-20)) })}>Anterior</button>
        <button disabled={offset+20 >= (current.data.total || 0)} onClick={() => setParams({ q:query, offset:String(offset+20) })}>Próxima</button>
      </nav>}
    </div>
    {results.length > 0 && <BibleCredits edition={current?.edition} />}
  </div></main>;
}
