import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, X } from 'lucide-react';
import { commentaryForVerse, commentaryTitle } from '../lib/commentaries';
import './CommentaryPassages.css';
import { commentarySections } from '../lib/commentarySections';
import { chapterVerses, paragraphReferences, referenceLabel } from '../lib/commentaryReferences';
import { trackScripture } from '../lib/fums';

export default function CommentaryPassages({ content, document, book, renderContent, versionLabel, fumsToken }) {
  const [opened, setOpened] = useState(null);
  const [selectedVerse, setSelectedVerse] = useState(null);
  const [bibleShare, setBibleShare] = useState(() => {
    try {
      const value = localStorage.getItem('commentary-bible-share');
      return value !== null && Number.isFinite(Number(value)) ? Math.max(0, Math.min(65, Number(value))) : 40;
    } catch { return 40; }
  });
  const [mobile, setMobile] = useState(() => window.matchMedia?.('(max-width: 600px)').matches || false);
  const panel = useRef(null);
  const closeButton = useRef(null);
  const trigger = useRef(null);
  const biblePane = useRef(null);
  const drag = useRef(null);
  const lastSplit = useRef(bibleShare || 40);
  const studyOpen = mobile && Boolean(opened) && bibleShare > 0;
  function resize(value, save = false) {
    const next = Math.max(0, Math.min(65, Math.round(value)));
    setBibleShare(next);
    if (save) {
      if (next > 0) lastSplit.current = next;
      try { localStorage.setItem('commentary-bible-share', String(next)); } catch { /* Optional layout preference. */ }
    }
    return next;
  }
  function startResize(event) {
    if (event.button != null && event.button !== 0) return;
    const height = panel.current?.getBoundingClientRect().height;
    if (!height) return;
    drag.current = { pointer: event.pointerId, y: event.clientY, height, start: bibleShare, current: bibleShare };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }
  function moveResize(event) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    const value = current.start + (event.clientY - current.y) / current.height * 100;
    current.current = resize(value <= 8 ? 0 : value);
  }
  function endResize(event, cancel = false) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    drag.current = null;
    resize(cancel ? current.start : current.current, !cancel);
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function resizeWithKeyboard(event) {
    const values = { ArrowUp: bibleShare - 5, ArrowDown: bibleShare + 5, Home: 0, End: 65 };
    if (!(event.key in values)) return;
    event.preventDefault();
    resize(values[event.key], true);
  }
  useEffect(() => {
    if (studyOpen && fumsToken) trackScripture(fumsToken);
  }, [studyOpen, fumsToken]);
  function close() {
    setOpened(null);
    if (trigger.current?.isConnected) trigger.current.focus({ preventScroll: true });
  }
  const open = useCallback((entry, element, verse = null) => {
    if (element && !panel.current?.contains(element)) trigger.current = element;
    setSelectedVerse(verse);
    setOpened(entry);
  }, []);
  useEffect(() => { setOpened(null); }, [document]);
  useEffect(() => {
    const query = window.matchMedia?.('(max-width: 600px)');
    if (!query) return;
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);
  useEffect(() => {
    if (!opened || !mobile) return;
    const body = window.document.body;
    const y = window.scrollY;
    const properties = ['position', 'top', 'left', 'right', 'width', 'overflow'];
    const previous = Object.fromEntries(properties.map(property => [property, body.style[property]]));
    Object.assign(body.style, { position: 'fixed', top: `-${y}px`, left: '0', right: '0', width: '100%', overflow: 'hidden' });
    return () => {
      Object.assign(body.style, previous);
      window.scrollTo({ top: y, behavior: 'instant' });
    };
  }, [opened, mobile]);
  useEffect(() => {
    if (!opened) return;
    closeButton.current?.focus({ preventScroll: true });
    const body = panel.current?.querySelector('.commentary-body');
    if (body) {
      const selected = body.querySelector('[data-commentary-selected="true"]');
      body.scrollTop = selected ? Math.max(0, selected.offsetTop - 16) : 0;
    }
    const verseElement = biblePane.current?.querySelector(`[data-number="${selectedVerse}"]`);
    if (verseElement) biblePane.current.scrollTop = Math.max(0, verseElement.offsetTop - 20);
    const keydown = event => {
      if (event.key === 'Escape') {
        setOpened(null);
        if (trigger.current?.isConnected) trigger.current.focus({ preventScroll: true });
      }
      if (event.key === 'Tab' && mobile) {
        const focusable = [...panel.current.querySelectorAll('button, a[href], summary, [tabindex="0"]')].filter(element => {
          if (element.closest('[hidden]')) return false;
          const closed = element.closest('details:not([open])');
          return !closed || (element.tagName === 'SUMMARY' && element.parentElement === closed);
        });
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && window.document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && window.document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.document.addEventListener('keydown', keydown);
    return () => window.document.removeEventListener('keydown', keydown);
  }, [opened, mobile, selectedVerse]);
  const actions = useMemo(() => ({
    selectedVerse,
    hasCommentary: verse => Boolean(commentaryForVerse(document.entries, verse)),
    selectVerse: (verse, element) => open(commentaryForVerse(document.entries, verse), element, verse),
  }), [selectedVerse, document.entries, open]);
  const mainScripture = useMemo(() => renderContent(content, 'commented', actions), [content, renderContent, actions]);
  const studyScripture = useMemo(() => mobile ? renderContent(content, 'study', actions) : null, [mobile, content, renderContent, actions]);
  const verses = chapterVerses(content).filter(verse => commentaryForVerse(document.entries, verse));
  const verseIndex = verses.indexOf(selectedVerse);
  const move = direction => {
    const verse = verses[verseIndex + direction];
    const entry = commentaryForVerse(document.entries, verse);
    if (entry) open(entry, null, verse);
  };
  return <div className="commented-scripture">
    <div className="commentary-access">
      <p className="commentary-hint">Toque no número do versículo para ver o comentário.</p>
      {document.entries.filter(entry => entry.kind !== 'passage').map(entry =>
        <button key={entry.id} type="button" className="commentary-toggle" aria-haspopup="dialog"
          onClick={event => open(entry, event.currentTarget)}>
          Ler comentário <span className="commentary-range">· {commentaryTitle(entry, book)}</span><ChevronRight size={13} aria-hidden="true" />
        </button>)}
    </div>
    {mainScripture}
    {opened && createPortal(<>
      {mobile && <button type="button" className="commentary-backdrop" tabIndex={-1} aria-label="Fechar painel de comentário" onClick={close} />}
      <aside ref={panel} className="commentary-panel" style={{ '--study-bible-share': `${bibleShare}%` }} role="dialog" aria-modal={mobile ? 'true' : 'false'} aria-label={`Comentário de ${commentaryTitle(opened, book)}`}>
        <header className="commentary-panel-header"><div><span>COMENTÁRIO BÍBLICO</span><strong>{commentaryTitle(opened, book)}</strong></div>
          <button ref={closeButton} type="button" aria-label="Fechar comentário" onClick={close}><X size={20} /></button>
        </header>
        {mobile && <section className="commentary-bible-pane" hidden={bibleShare === 0} aria-label="Bíblia para leitura simultânea">
          <header className="commentary-bible-header"><div><span>BÍBLIA{versionLabel ? ` · ${versionLabel}` : ''}</span><strong>{book} {opened.start.chapter}{selectedVerse ? `:${selectedVerse}` : ''}</strong></div>
            {selectedVerse && <nav aria-label="Versículo em estudo">
              <button type="button" aria-label="Versículo anterior" disabled={verseIndex <= 0} onClick={() => move(-1)}><ChevronLeft size={18} /></button>
              <button type="button" aria-label="Próximo versículo" disabled={verseIndex < 0 || verseIndex >= verses.length - 1} onClick={() => move(1)}><ChevronRight size={18} /></button>
            </nav>}
          </header>
          <div ref={biblePane} className="commentary-bible-scroll scripture-content">{studyScripture}</div>
        </section>}
        {mobile && <div className="commentary-pane-divider">
          <div className="commentary-resize-handle" role="separator" tabIndex={0} aria-orientation="horizontal"
            aria-label="Ajustar espaço do comentário" aria-valuemin={35} aria-valuemax={100} aria-valuenow={100 - bibleShare}
            aria-valuetext={bibleShare === 0 ? 'Comentário em tela inteira' : `${100 - bibleShare}% para o comentário`}
            onPointerDown={startResize} onPointerMove={moveResize} onPointerUp={event => endResize(event)}
            onPointerCancel={event => endResize(event, true)} onLostPointerCapture={event => endResize(event, true)}
            onKeyDown={resizeWithKeyboard} onDoubleClick={() => resize(bibleShare === 0 ? lastSplit.current : 0, true)}>
            <span className="commentary-resize-grip" aria-hidden="true" />
            <div><span>COMENTÁRIO</span><strong>{commentaryTitle(opened, book)}</strong></div>
            <span className="commentary-resize-hint">Arraste</span>
          </div>
          <button type="button" className="commentary-expand-button" aria-label={bibleShare === 0 ? 'Voltar à leitura dividida' : 'Comentário em tela inteira'}
            onClick={() => resize(bibleShare === 0 ? lastSplit.current : 0, true)}>
            {bibleShare === 0 ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        </div>}
        <CommentaryContent entry={opened} document={document} book={book} selectedVerse={selectedVerse} />
      </aside></>, window.document.body)}
  </div>;
}

function ReferenceText({ run }) {
  // Keep the source's labels and complete OSIS targets visible for verification.
  return run.reference ? <span className="commentary-reference" title={run.reference}>{run.reference.split(/\s+/).map(referenceLabel).filter(Boolean).join('; ') || run.text}</span> :
    run.emphasis ? <em>{run.text}</em> : run.text;
}

export function CommentaryBody({ entry, document, book, selectedVerse }) {
  const title = commentaryTitle(entry, book);
  const range = entry.kind === 'passage' && entry.start.verse !== entry.end.verse;
  const sections = commentarySections(entry);
  const subdivided = sections.some(section => section.start !== null);
  function renderBlock(block) {
    const text = block.runs.map(run => run.text).join('').trim();
    const outline = /^(?:[IVXLCDM]+\.|\d+\.|\[\d+\.\])\s/.test(text);
    const major = /^[IVXLCDM]+\.\s/.test(text);
    const runs = block.runs.map((run, index) => <ReferenceText key={index} run={run} />);
    const references = !subdivided ? paragraphReferences(block, book, entry.start.chapter) : [];
    return block.kind === 'heading' ? <h3 key={block.id}>{runs}</h3> :
      <div key={block.id} className="commentary-paragraph">
        {references.length > 0 && <div className="commentary-paragraph-references"><span>Versículos citados neste parágrafo:</span>{references.map(label => <span key={label} className="commentary-reference-chip">{label}</span>)}</div>}
        <p className={major ? 'commentary-topic commentary-topic-major' : outline ? 'commentary-topic' : undefined}>{runs}</p>
      </div>;
  }
  return <div className="commentary-body">
      <header className="commentary-context">
        <span className="commentary-context-label">{entry.kind === 'passage' ? 'PASSAGEM COMENTADA' : 'INTRODUÇÃO'}</span>
        <h2>{title}</h2>
        {selectedVerse && <p className="commentary-selected-label">Você selecionou {book} {entry.start.chapter}:{selectedVerse}.</p>}
        {range && <p className="commentary-scope">Uma explicação conjunta para os versículos {entry.start.verse} a {entry.end.verse}.</p>}
        {range && !subdivided && <p className="commentary-scope">O autor comenta esse trecho em conjunto. As marcações abaixo mostram as referências citadas em cada parágrafo.</p>}
        <p className="commentary-author">Matthew Henry <span>{document.translation ? 'Tradução do Bíblia Vida · Prévia' : 'Original em inglês'}</span></p>
      </header>
      <div className="commentary-explanation" lang={document.translation ? 'pt-BR' : 'en'}>
        {sections.map(section => <section key={section.id} className="commentary-verse-section" data-commentary-selected={section.start !== null && selectedVerse >= section.start && selectedVerse <= section.end ? 'true' : undefined} aria-label={section.start === null ? 'Explicação geral do trecho' : `${book} ${entry.start.chapter}:${section.start}${section.end !== section.start ? `–${section.end}` : ''}`}>
          {subdivided && <h4 className="commentary-verse-heading">{section.start === null ? 'Explicação geral do trecho' : <><span>{section.start === section.end ? 'VERSÍCULO' : 'VERSÍCULOS'}</span> {section.start}{section.end !== section.start ? `–${section.end}` : ''}</>}</h4>}
          {section.blocks.map(block => entry.kind === 'passage' && block === entry.blocks[1] && entry.blocks[0].kind === 'heading' && /^\s*\d+\s/.test(block.runs.map(run => run.text).join('')) ?
            <details key={block.id} className="commentary-quotation"><summary>Passagem citada na obra</summary>{renderBlock(block)}</details> : renderBlock(block))}
        </section>)}
      </div>
      <footer><details className="commentary-credits"><summary>Sobre {document.translation ? 'a tradução e ' : ''}a fonte</summary>
        {document.translation && <p className="commentary-draft">{document.translation.method}</p>}
        Matthew Henry · MHC {document.provenance.version} · Domínio público.
        {' '}<a href={document.provenance.source} target="_blank" rel="noopener noreferrer">Fonte: CrossWire</a>
        {' · '}Texto original preparado a partir da CCEL.
        {document.translation && <span className="commentary-model-credit">{document.translation.modelCredit}</span>}
      </details>
      </footer>
    </div>;
}

const CommentaryContent = memo(CommentaryBody);
