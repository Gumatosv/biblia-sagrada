import { useEffect, useId, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { addDays, dateISO, formatReadingDate, parseDate } from '../utils/readingDates';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const PRESETS = [{ days: 30, label: '30 dias' }, { days: 90, label: '90 dias' }, { days: 180, label: '180 dias' }, { days: 365, label: '1 ano' }];

export default function GoalDatePicker({ value, onChange, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => parseDate(value) || new Date());
  const container = useRef(null);
  const trigger = useRef(null);
  const calendarId = useId();
  const today = dateISO();
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const dayCount = new Date(year, monthIndex + 1, 0).getDate();
  const currentYear = new Date().getFullYear();
  const startYear = Math.min(currentYear, year);
  const endYear = Math.max(currentYear + 15, year);
  const years = Array.from({ length: endYear - startYear + 1 }, (_, index) => startYear + index);

  useEffect(() => {
    if (!open) return;
    function onOutside(event) { if (!container.current?.contains(event.target)) setOpen(false); }
    function onEscape(event) {
      if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); }
    }
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onEscape);
    return () => { document.removeEventListener('pointerdown', onOutside); document.removeEventListener('keydown', onEscape); };
  }, [open]);

  function choose(date) { onChange(date); setOpen(false); trigger.current?.focus(); }
  const previousMonth = dateISO(new Date(year, monthIndex, 0)) >= today;

  return (
    <div className="goal-date-picker" ref={container}>
      <label className="progress-field-label" id={`${calendarId}-label`}>Quando você quer concluir?</label>
      <div className="goal-date-presets" role="group" aria-label="Prazos sugeridos">
        {PRESETS.map(preset => (
          <button type="button" key={preset.days} disabled={disabled} aria-pressed={value === addDays(preset.days)}
            onClick={() => choose(addDays(preset.days))}>{preset.label}</button>
        ))}
      </div>
      <button type="button" ref={trigger} className="goal-date-trigger" disabled={disabled}
        aria-labelledby={`${calendarId}-label ${calendarId}-value`} aria-expanded={open} aria-controls={calendarId}
        onClick={() => { setMonth(parseDate(value) || new Date()); setOpen(current => !current); }}>
        <CalendarDays size={18} strokeWidth={1.6} />
        <span id={`${calendarId}-value`}>{formatReadingDate(value)}</span><ChevronDown size={16} />
      </button>
      {open && !disabled && (
        <div id={calendarId} className="goal-calendar" role="group" aria-label="Escolher data de conclusão">
          <div className="goal-calendar-heading">
            <button type="button" aria-label="Mês anterior" disabled={!previousMonth} onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}><ChevronLeft size={18} /></button>
            <select aria-label="Mês" value={monthIndex} onChange={event => setMonth(new Date(year, Number(event.target.value), 1))}>
              {MONTHS.map((name, index) => <option key={name} value={index}>{name}</option>)}
            </select>
            <select aria-label="Ano" value={year} onChange={event => setMonth(new Date(Number(event.target.value), monthIndex, 1))}>
              {years.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
            <button type="button" aria-label="Próximo mês" onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}><ChevronRight size={18} /></button>
          </div>
          <div className="goal-calendar-grid">
            {WEEKDAYS.map(day => <span className="goal-weekday" key={day} aria-hidden="true">{day}</span>)}
            {Array.from({ length: firstDay }, (_, index) => <span key={`empty-${index}`} />)}
            {Array.from({ length: dayCount }, (_, index) => {
              const day = index + 1;
              const iso = dateISO(new Date(year, monthIndex, day));
              return <button type="button" key={iso} disabled={iso < today} aria-label={formatReadingDate(iso)}
                aria-pressed={value === iso} aria-current={iso === today ? 'date' : undefined}
                onClick={() => choose(iso)}>{day}</button>;
            })}
          </div>
          <div className="goal-calendar-footer"><span>Selecione o dia para confirmar</span><button type="button" onClick={() => choose(today)}>Hoje</button></div>
        </div>
      )}
    </div>
  );
}
