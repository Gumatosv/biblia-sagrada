import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Sun } from 'lucide-react';
import { loadChapter, useBibleVersion } from '../lib/bible';
import { BibleCredits, useScriptureTracking } from './ScriptureContent';
import './BibleVersionPicker.css';

export function extractVerse(content, number) {
  let active = false;
  const parts = [];
  function visit(items) {
    for (const node of items || []) {
      if (node.name === 'note') continue;
      if (node.name === 'verse') {
        const [start, end = start] = String(node.attrs?.number || '').split('-').map(Number);
        active = number >= start && number <= end;
      } else if (node.type === 'text') {
        if (active) parts.push(node.text || '');
      } else {
        visit(node.items);
        if (node.name === 'para' && active) parts.push('\n');
      }
    }
  }
  visit(content);
  return parts.join('').trim();
}

export default function DailyVerseCard({ verse }) {
  const { selectedId, edition, loading, error: versionError, retry } = useBibleVersion();
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const identity = `${selectedId}:${verse.book}:${verse.chapter}:${verse.verse}`;
  const current = result?.identity === identity ? result : null;
  useScriptureTracking(!loading && !versionError ? current?.response.meta.fumsToken : null);
  useEffect(() => {
    setError('');
    if (!selectedId || loading || versionError) return;
    const controller = new AbortController();
    loadChapter(selectedId, verse.book, verse.chapter, { signal: controller.signal }).then(response => {
      if (controller.signal.aborted) return;
      const text = extractVerse(response.data.content, verse.verse);
      if (!text) throw new Error('O versículo do dia não está disponível nesta edição.');
      setResult({ identity, response, text });
    }).catch(cause => { if (!controller.signal.aborted) setError(cause.message); });
    return () => controller.abort();
  }, [selectedId, verse.book, verse.chapter, verse.verse, identity, loading, versionError, attempt]);
  const message = versionError || error;
  const ready = current && !loading && !message;
  return <article className="home-verse" aria-labelledby="daily-title">
    <div className="home-verse-top">
      <span className="home-label" id="daily-title"><Sun size={17} strokeWidth={1.5} /> VERSÍCULO DO DIA</span>
      <span className="home-version">{edition?.code || 'BÍBLIA'}</span>
    </div>
    <span className="home-quote-mark" aria-hidden="true"><BookOpen size={30} /></span>
    {ready ? <blockquote>{current.text}</blockquote> : <p className="home-verse-status" role="status">
      {message || 'Carregando o versículo do dia…'}
      {message && <button type="button" onClick={() => { setResult(null); setError(''); versionError ? retry() : setAttempt(value => value + 1); }}>Tentar novamente</button>}
    </p>}
    <div className="home-verse-bottom">
      <div><span className="home-verse-line" /><cite>{verse.book} {verse.chapter}:{verse.verse}</cite></div>
      <Link to={`/leitura/${encodeURIComponent(verse.book)}/${verse.chapter}?v=${verse.verse}`} aria-label={`Ler ${verse.book} ${verse.chapter}:${verse.verse} no capítulo`}><ArrowRight size={21} /></Link>
    </div>
    {ready && <BibleCredits edition={current.response.edition} />}
  </article>;
}
