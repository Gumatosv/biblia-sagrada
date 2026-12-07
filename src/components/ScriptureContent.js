import { useEffect, useRef } from 'react';
import { trackScripture } from '../lib/fums';
import CommentaryPassages from './CommentaryPassages';
export function copyrightText(value) {
  const textarea = document.createElement('textarea');
  textarea.innerHTML = String(value || '').replace(/<[^>]*>/g, '');
  return textarea.value;
}
export function BibleCredits({ edition }) {
  if (!edition) return null;
  return <footer className="bible-credits"><p>{edition.code} — {edition.name}</p><p>{copyrightText(edition.copyright)}</p>
    <div className="bible-credits-source"><a href="https://api.bible" target="_blank" rel="noopener noreferrer">Fonte: API.Bible</a></div></footer>;
}
export function useScriptureTracking(token) {
  const tracked = useRef(null);
  useEffect(() => {
    if (!token) { tracked.current = null; return; }
    if (token && tracked.current !== token) { trackScripture(token); tracked.current = token; }
  }, [token]);
}
function nodes(items, prefix = '', commentaryActions) {
  return (Array.isArray(items) ? items : []).map((node, index) => {
    const key = `${prefix}-${index}`;
    if (node.type === 'text') return <span key={key}>{node.text}</span>;
    const attrs = node.attrs || {};
    if (node.name === 'note') return null;
    if (node.name === 'verse') return commentaryActions?.hasCommentary(Number(String(attrs.number).split('-')[0])) ?
      <button key={key} type="button" className="api-verse-number commentary-verse-button" data-number={attrs.number} aria-pressed={commentaryActions.selectedVerse === Number(String(attrs.number).split('-')[0])} aria-haspopup="dialog" title="Ver comentário" aria-label={`Ver comentário do versículo ${attrs.number}`} onClick={event => commentaryActions.selectVerse(Number(String(attrs.number).split('-')[0]), event.currentTarget)}>{attrs.number}</button> :
      <span key={key} className="api-verse-number" data-number={attrs.number}>{attrs.number}</span>;
    const className = String(attrs.style || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const children = nodes(node.items, key, commentaryActions);
    return node.name === 'para' ? <p key={key} className={className}>{children}</p> : <span key={key} className={className}>{children}</span>;
  });
}
export default function ScriptureContent({ response, targetVerse, label, fontSize, commentary, book }) {
  const article = useRef(null);
  useScriptureTracking(response?.meta?.fumsToken);
  useEffect(() => {
    if (!Number.isInteger(targetVerse) || targetVerse < 1) return;
    const element = [...(article.current?.querySelectorAll('[data-number]') || [])].find(item => {
      const [start,end = start] = String(item.dataset.number).split('-').map(Number);
      return targetVerse >= start && targetVerse <= end;
    });
    if (element) {
      element.classList.add('reader-verse-highlight');
      element.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      return () => element.classList.remove('reader-verse-highlight');
    }
  }, [response, targetVerse, commentary]);
  return <>
    <article ref={article} className="reader-text scripture-content" aria-label={label} style={{ '--reader-font-size': `${fontSize}px` }}>
      {commentary ? <CommentaryPassages content={response?.data?.content} document={commentary} book={book} renderContent={nodes} versionLabel={response?.edition?.code} fumsToken={response?.meta?.fumsToken} /> : nodes(response?.data?.content)}
    </article>
    <BibleCredits edition={response?.edition} />
  </>;
}
