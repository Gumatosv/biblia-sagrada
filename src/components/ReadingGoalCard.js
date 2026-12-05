import { useEffect, useState } from 'react';
import { Pencil, ArrowRight, CalendarDays, Trash2 } from 'lucide-react';
import { getReadingGoal, saveReadingGoal, deleteReadingGoal } from '../lib/readingGoal';
import { dateISO, daysUntil, formatReadingDate, parseDate } from '../utils/readingDates';
import GoalDatePicker from './GoalDatePicker';

const SCOPES = { biblia: 'Bíblia inteira', antigo: 'Antigo Testamento', novo: 'Novo Testamento' };

export default function ReadingGoalCard({ userId, totals }) {
  const [loading, setLoading] = useState(true);
  const [goal, setGoal] = useState(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scope, setScope] = useState('biblia');
  const [date, setDate] = useState('');
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setLoadFailed(false); setGoal(null); setEditing(false);
    setScope('biblia'); setDate(''); setConfirmRemove(false);
    getReadingGoal(userId).then(data => {
      if (!active) return;
      setGoal(data); setScope(data?.escopo || 'biblia'); setDate(data?.data_alvo || '');
    }).catch(() => { if (active) { setLoadFailed(true); setError('Não foi possível carregar sua meta.'); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId, retry]);

  async function save(event) {
    event.preventDefault();
    if (!parseDate(date) || date < dateISO()) { setError('Escolha hoje ou uma data futura para sua meta.'); return; }
    setSaving(true); setError('');
    try {
      if (!await saveReadingGoal(userId, scope, date)) { setError('Não foi possível salvar. Tente novamente.'); return; }
      setGoal({ escopo: scope, data_alvo: date }); setEditing(false);
    } finally { setSaving(false); }
  }

  async function remove() {
    setSaving(true); setError('');
    try {
      if (!await deleteReadingGoal(userId)) { setError('Não foi possível remover sua meta.'); return; }
      setGoal(null); setDate(''); setConfirmRemove(false);
    } finally { setSaving(false); }
  }

  const activeScope = editing || !goal ? scope : goal.escopo;
  const count = totals[activeScope] || { read: 0, total: 0 };
  const remaining = Math.max(count.total - count.read, 0);
  const activeDate = editing || !goal ? date : goal.data_alvo;
  const days = daysUntil(activeDate);
  const perDay = days !== null && days >= 0 ? Math.ceil(remaining / Math.max(days + 1, 1)) : null;

  return (
    <section className="progress-goal progress-panel" aria-labelledby="reading-goal-title" aria-busy={loading || saving}>
      <div className="progress-card-heading"><h2 id="reading-goal-title">Meta de leitura</h2></div>
      {loading ? <p className="progress-muted" role="status">Carregando sua meta…</p> : loadFailed ? (
        <><p className="progress-error" role="alert">{error}</p><button className="progress-secondary" onClick={() => setRetry(value => value + 1)}>Tentar novamente</button></>
      ) : !goal && !editing ? (
        <button type="button" className="progress-secondary" onClick={() => setEditing(true)}>Criar meta<ArrowRight size={14} /></button>
      ) : editing ? (
        <form onSubmit={save} className="goal-form">
          <fieldset disabled={saving}>
            <legend className="progress-field-label">O que você quer ler?</legend>
            <div className="goal-scope-options">
              {Object.entries(SCOPES).map(([key, label]) => <label key={key} className={scope === key ? 'selected' : ''}>
                <input type="radio" name="goal-scope" value={key} checked={scope === key} onChange={() => setScope(key)} />{label}
              </label>)}
            </div>
          </fieldset>
          <GoalDatePicker value={date} disabled={saving} onChange={value => { setDate(value); setError(''); }} />
          {perDay !== null && <p className="progress-muted">{remaining === 0 ? 'Leitura concluída.' : <strong>{perDay} {perDay === 1 ? 'capítulo por dia' : 'capítulos por dia'}</strong>}</p>}
          {error && <p className="progress-error" role="alert">{error}</p>}
          <div className="goal-actions">
            <button className="progress-primary" type="submit" disabled={!date || saving}>{saving ? 'Salvando…' : goal ? 'Salvar alterações' : 'Definir minha meta'}<ArrowRight size={15} /></button>
            <button type="button" disabled={saving} className="progress-text-button" onClick={() => { setEditing(false); setScope(goal?.escopo || 'biblia'); setDate(goal?.data_alvo || ''); setError(''); }}>Cancelar</button>
          </div>
        </form>
      ) : (
        <div className="goal-saved">
          <p className="goal-scope-title">{SCOPES[goal.escopo]}</p>
          <p className="goal-deadline"><CalendarDays size={15} />Até {formatReadingDate(goal.data_alvo)}</p>
          <p className="goal-simple-pace">{remaining === 0 ? 'Meta concluída.' : days < 0 ? 'Prazo encerrado. Você pode ajustar a data.' : `${perDay} ${perDay === 1 ? 'capítulo' : 'capítulos'} por dia`}</p>
          {error && <p className="progress-error" role="alert">{error}</p>}
          {confirmRemove ? <div className="goal-remove-confirm"><p>Remover apenas a meta? Seus capítulos lidos serão mantidos.</p><div className="goal-actions"><button type="button" disabled={saving} className="progress-danger" onClick={remove}>{saving ? 'Removendo…' : 'Remover meta'}</button><button type="button" disabled={saving} className="progress-text-button" onClick={() => setConfirmRemove(false)}>Manter meta</button></div></div> :
            <div className="goal-actions"><button type="button" className="progress-secondary" onClick={() => { setEditing(true); setError(''); }}><Pencil size={14} />Editar meta</button><button type="button" className="progress-text-button" onClick={() => setConfirmRemove(true)}><Trash2 size={14} />Remover</button></div>}
        </div>
      )}
    </section>
  );
}
