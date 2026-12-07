import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import './BibleVersionPicker.css';
export default function BibleVersionPicker({ selection, id = 'bible-version', label = 'Versão da Bíblia' }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef(null);
  const trigger = useRef(null);
  const disabled = selection.loading || !selection.versions.length;
  const selected = selection.versions.find(item => item.id === selection.selectedId);
  const selectedIndex = Math.max(0, selection.versions.findIndex(item => item.id === selection.selectedId));
  const expanded = open && !disabled;
  useEffect(() => {
    if (!expanded) return;
    const dismiss = event => { if (!root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [expanded]);
  function choose(item) {
    selection.selectVersion(item.id);
    setOpen(false);
    trigger.current?.focus();
  }
  function onKeyDown(event) {
    if (event.key === 'Escape') { event.preventDefault(); setOpen(false); return; }
    if (event.key === 'Tab') { setOpen(false); return; }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      if (!expanded) { setActive(selectedIndex); setOpen(true); return; }
      setActive(index => event.key === 'Home' ? 0 : event.key === 'End' ? selection.versions.length - 1 :
        (index + (event.key === 'ArrowDown' ? 1 : -1) + selection.versions.length) % selection.versions.length);
    } else if ((event.key === 'Enter' || event.key === ' ') && expanded) {
      event.preventDefault();
      if (selection.versions[active]) choose(selection.versions[active]);
    }
  }
  return <div ref={root} className="bible-version-picker">
    <label id={`${id}-label`} htmlFor={id}>{label}</label>
    <div className="bible-version-control">
      <button ref={trigger} id={id} type="button" role="combobox" aria-labelledby={`${id}-label`}
        aria-haspopup="listbox" aria-expanded={expanded} aria-controls={`${id}-options`}
        aria-activedescendant={expanded ? `${id}-option-${active}` : undefined}
        className="bible-version-trigger" disabled={disabled} onKeyDown={onKeyDown}
        onClick={() => { setActive(selectedIndex); setOpen(value => !value); }}>
        {selected ? <><span className="bible-version-code">{selected.code}</span><span className="bible-version-name">{selected.name}</span></> :
          <span className="bible-version-name">{selection.loading ? 'Consultando edições…' : 'Nenhuma edição disponível'}</span>}
        <ChevronDown size={16} className={expanded ? 'bible-version-chevron expanded' : 'bible-version-chevron'} aria-hidden="true" />
      </button>
      {expanded && <ul id={`${id}-options`} role="listbox" aria-labelledby={`${id}-label`} className="bible-version-options">
        {selection.versions.map((item, index) => <li key={item.id} role="presentation">
          <button type="button" id={`${id}-option-${index}`} role="option" aria-selected={item.id === selection.selectedId}
            tabIndex={-1} className={index === active ? 'bible-version-option active' : 'bible-version-option'}
            onPointerMove={() => setActive(index)} onMouseDown={event => event.preventDefault()} onClick={() => choose(item)}>
            <span className="bible-version-code">{item.code}</span><span className="bible-version-name">{item.name}</span>
            {item.id === selection.selectedId && <Check size={16} className="bible-version-check" aria-hidden="true" />}
          </button>
        </li>)}
      </ul>}
    </div>
    {selection.error && <div className="bible-version-error" role="alert"><p>{selection.error}</p><button type="button" onClick={selection.retry}>Consultar novamente</button></div>}
  </div>;
}
