import React, { useEffect, useMemo, useState } from 'react';
import { Trophy, Plus, Pencil, Trash2, ChevronDown, ChevronUp, MapPin, CalendarDays, Waves, Loader2, Save, X } from 'lucide-react';
import { SwimTime, Stroke } from '../../types';
import { MOCK_GROUPS, timeToSeconds } from '../../constants';
import { athleteCategory } from '../utils/category';
import { loadCoachTeams, CoachTeam } from '../data/teams';
import { todayStr, formatDateBr } from '../data/trainingPlans';
import { maskSwimTime, isValidSwimTime } from '../utils/swimTime';
import {
  TeamCompetition, CompetitionInput, CompetitionResult, CompetitionType, CompetitionPriority,
  createCompetition, updateCompetition, saveResults, deleteCompetition, eventsFor, courseFor,
} from '../data/competitions';

interface CompetitionsProps {
  competitions: TeamCompetition[];
  userRole: string;
  userId: string;
  onReload: () => Promise<void>;
  onAddTimes: (times: SwimTime[]) => Promise<SwimTime[]>;     // grava na aba Tempos e devolve os salvos
  onRemoveTimes: (ids: string[]) => Promise<string | null>;    // apaga da aba Tempos
}

const inputClass =
  'w-full p-3 bg-slate-950 border border-white/10 rounded-xl font-bold text-white text-sm outline-none focus:ring-2 focus:ring-primary';
const labelClass = 'text-[12px] font-black text-slate-400 uppercase tracking-widest';
const primaryBtn =
  'flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-widest hover:bg-sky-600 disabled:opacity-50 disabled:cursor-not-allowed';
const ghostBtn =
  'flex items-center gap-1 px-3 py-2 rounded-lg border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/5 disabled:opacity-50';

const PRIORITY_STYLE: Record<CompetitionPriority, string> = {
  A: 'bg-red-500/20 text-red-300 border-red-500/30',
  B: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  C: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
};
const PRIORITY_HELP = 'A = principal da temporada · B = importante · C = preparatória';

const categoryName = (id: string) => MOCK_GROUPS.find((g) => g.id === id)?.name || id;

const dateRange = (c: TeamCompetition) =>
  c.endDate && c.endDate !== c.startDate ? `${formatDateBr(c.startDate)} a ${formatDateBr(c.endDate)}` : formatDateBr(c.startDate);

// Estilo e distância a partir do nome da prova (ex.: "100m Costas", "5k")
function strokeAndDistance(event: string, type: CompetitionType) {
  if (type === 'OpenWater') {
    const km = parseFloat(event.replace('k', ''));
    const distance = event.endsWith('k') ? Math.round(km * 1000) : parseInt(event, 10) || 0;
    return { distance, stroke: Stroke.Free };
  }
  const distance = parseInt(event, 10) || 0;
  let stroke = Stroke.Free;
  if (event.includes('Costas')) stroke = Stroke.Back;
  else if (event.includes('Peito')) stroke = Stroke.Breast;
  else if (event.includes('Borboleta')) stroke = Stroke.Fly;
  else if (event.includes('Medley')) stroke = Stroke.IM;
  return { distance, stroke };
}

const emptyDraft = (teamId: string): CompetitionInput => {
  const today = todayStr();
  return { teamId, name: '', startDate: today, endDate: today, location: '', type: 'Pool', poolSize: '50m', priority: 'B', categoryIds: [] };
};

interface ResultRow { key: string; athleteId: string; event: string; time: string; }
const newRow = (): ResultRow => ({ key: `${Date.now()}-${Math.random()}`, athleteId: '', event: '', time: '' });

type DeleteTarget =
  | { kind: 'competition'; comp: TeamCompetition }
  | { kind: 'result'; comp: TeamCompetition; result: CompetitionResult };

const Competitions: React.FC<CompetitionsProps> = ({ competitions, userRole, userId, onReload, onAddTimes, onRemoveTimes }) => {
  const isCoach = userRole === 'Coach';
  const [teams, setTeams] = useState<CoachTeam[]>([]);
  const [view, setView] = useState<'upcoming' | 'past'>('upcoming');
  const [draft, setDraft] = useState<CompetitionInput | null>(null);
  const [editing, setEditing] = useState<TeamCompetition | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [rows, setRows] = useState<ResultRow[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (isCoach && userId) loadCoachTeams(userId).then(setTeams);
  }, [isCoach, userId]);

  const today = todayStr();
  const list = useMemo(() => {
    // Já começou (ou acabou) = realizada; só as que ainda vão começar ficam em Próximas
    const upcoming = competitions.filter((c) => c.startDate > today);
    const past = competitions.filter((c) => c.startDate <= today).reverse(); // mais recente primeiro
    return view === 'upcoming' ? upcoming : past;
  }, [competitions, view, today]);

  const teamName = (id: string) => (teams.length > 1 ? teams.find((t) => t.id === id)?.name : undefined);

  // ── Criar / editar competição ──────────────────────────────────────
  const openNew = () => {
    setEditing(null);
    setDraft(emptyDraft(teams[0]?.id || ''));
    setError('');
    setNotice('');
  };

  const openEdit = (c: TeamCompetition) => {
    const { id, results, ...input } = c;
    setEditing(c);
    setDraft(input);
    setError('');
    setNotice('');
  };

  const saveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.teamId) return setError('Escolha a equipe.');
    if (!draft.name.trim()) return setError('Informe o nome da competição.');
    if (!draft.startDate || !draft.endDate) return setError('Informe as datas.');
    if (draft.endDate < draft.startDate) return setError('A data final não pode ser antes da inicial.');
    if (editing && editing.results.length > 0) {
      const allowed = eventsFor(draft);
      const invalid = editing.results.filter((r) => !allowed.includes(r.event));
      if (invalid.length > 0) {
        return setError(`Essa troca de piscina/tipo deixaria ${invalid.length} resultado(s) com prova que não existe nela. Apague esses resultados antes.`);
      }
    }
    setBusy(true);
    const problem = editing ? await updateCompetition(editing, draft) : await createCompetition(draft);
    setBusy(false);
    if (problem) return setError(problem);
    setDraft(null);
    setEditing(null);
    setError('');
    setNotice(editing ? 'Competição atualizada.' : 'Competição criada.');
    await onReload();
  };

  const toggleCategory = (id: string) => {
    if (!draft) return;
    const has = draft.categoryIds.includes(id);
    setDraft({ ...draft, categoryIds: has ? draft.categoryIds.filter((c) => c !== id) : [...draft.categoryIds, id] });
  };

  // ── Resultados ─────────────────────────────────────────────────────
  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
    setRows([]);
    setError('');
  };

  const athletesFor = (c: TeamCompetition) => {
    const all = teams.find((t) => t.id === c.teamId)?.athletes ?? [];
    if (c.categoryIds.length === 0) return all;
    // Com categorias marcadas, mostra as delas (e quem ainda não tem data de nascimento)
    return all.filter((a) => {
      const cat = athleteCategory(a.birthDate, a.category)?.id;
      return !cat || c.categoryIds.includes(cat);
    });
  };

  const updateRow = (key: string, field: keyof ResultRow, value: string) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: field === 'time' ? maskSwimTime(value) : value } : r)));

  const saveRows = async (c: TeamCompetition) => {
    if (rows.length === 0) return;
    const bad = rows.findIndex((r) => !r.athleteId || !r.event || !isValidSwimTime(r.time));
    if (bad >= 0) return setError(`Linha ${bad + 1}: escolha o atleta, a prova e digite um tempo válido (ex.: 00:56.45).`);

    const athletes = teams.find((t) => t.id === c.teamId)?.athletes ?? [];
    const course = courseFor(c);
    const newTimes: SwimTime[] = rows.map((r) => {
      const { distance, stroke } = strokeAndDistance(r.event, c.type);
      return {
        id: '',
        athleteId: r.athleteId,
        date: c.startDate,
        event: r.event,
        stroke,
        distance,
        course,
        time: r.time,
        seconds: Math.round(timeToSeconds(r.time) * 100) / 100,
        type: 'Competição',
        meetName: c.name,
        meetId: c.id,
      };
    });

    setBusy(true);
    setError('');
    const saved = await onAddTimes(newTimes);
    if (saved.length !== newTimes.length) {
      setBusy(false);
      return setError('Os resultados não foram salvos. Confira a conexão e tente de novo.');
    }
    // Liga cada linha ao tempo salvo (mesmo atleta, prova e tempo)
    const pool = [...saved];
    const added: CompetitionResult[] = rows.map((r) => {
      const idx = pool.findIndex((t) => t.athleteId === r.athleteId && t.event === r.event && t.time === r.time);
      const match = idx >= 0 ? pool.splice(idx, 1)[0] : null;
      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        athleteId: r.athleteId,
        athleteName: athletes.find((a) => a.id === r.athleteId)?.name || 'Atleta',
        event: r.event,
        time: r.time,
        swimTimeId: match?.id ?? null,
      };
    });
    const problem = await saveResults(c, [...c.results, ...added]);
    if (problem) {
      // Desfaz os tempos para não ficarem soltos na aba Tempos
      await onRemoveTimes(saved.map((t) => t.id));
      setBusy(false);
      return setError(problem);
    }
    setBusy(false);
    setRows([]);
    setNotice(`${added.length} resultado(s) salvo(s). Os tempos também foram para a aba Tempos.`);
    await onReload();
  };

  // ── Apagar ─────────────────────────────────────────────────────────
  const linkedTimes = (t: DeleteTarget) =>
    (t.kind === 'competition' ? t.comp.results : [t.result]).map((r) => r.swimTimeId).filter(Boolean) as string[];

  const confirmDelete = async () => {
    const target = deleteTarget;
    if (!target) return;
    setBusy(true);
    setError('');
    const ids = linkedTimes(target);
    const timesError = ids.length > 0 ? await onRemoveTimes(ids) : null;
    if (timesError) {
      setBusy(false);
      setDeleteTarget(null);
      return setError(timesError);
    }
    let problem: string | null;
    if (target.kind === 'competition') {
      problem = await deleteCompetition(target.comp.id);
    } else {
      const removedId = target.result.id;
      problem = await saveResults(target.comp, target.comp.results.filter((r) => r.id !== removedId));
    }
    setBusy(false);
    setDeleteTarget(null);
    if (problem) return setError(problem);
    setNotice(target.kind === 'competition' ? 'Competição apagada.' : 'Resultado apagado.');
    await onReload();
  };

  // ── Telas ──────────────────────────────────────────────────────────
  const renderForm = () => {
    if (!draft) return null;
    return (
      <form onSubmit={saveDraft} className="bg-surface border border-white/10 rounded-2xl p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-black text-white uppercase italic tracking-widest">{editing ? 'Editar competição' : 'Nova competição'}</h3>
          <button type="button" onClick={() => { setDraft(null); setEditing(null); setError(''); }} className={ghostBtn}><X size={14} /> Cancelar</button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {teams.length > 1 && !editing && (
            <div className="space-y-2 md:col-span-2">
              <label htmlFor="comp-team" className={labelClass}>Equipe</label>
              <select id="comp-team" value={draft.teamId} onChange={(e) => setDraft({ ...draft, teamId: e.target.value })} className={inputClass}>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          )}
          <div className="space-y-2 md:col-span-2">
            <label htmlFor="comp-name" className={labelClass}>Nome</label>
            <input id="comp-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Ex.: Campeonato Paulista de Inverno" className={inputClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="comp-start" className={labelClass}>Primeiro dia</label>
            <input id="comp-start" type="date" value={draft.startDate} onChange={(e) => setDraft({ ...draft, startDate: e.target.value, endDate: draft.endDate < e.target.value ? e.target.value : draft.endDate })} className={inputClass} />
          </div>
          <div className="space-y-2">
            <label htmlFor="comp-end" className={labelClass}>Último dia</label>
            <input id="comp-end" type="date" min={draft.startDate} value={draft.endDate} onChange={(e) => setDraft({ ...draft, endDate: e.target.value })} className={inputClass} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <label htmlFor="comp-loc" className={labelClass}>Local</label>
            <input id="comp-loc" value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} placeholder="Ex.: Conjunto Desportivo Baby Barioni" className={inputClass} />
          </div>
          <div className="space-y-2">
            <p className={labelClass}>Tipo</p>
            <div className="flex flex-wrap gap-2">
              {([['Pool', 'Piscina 50 m', '50m'], ['Pool', 'Piscina 25 m', '25m'], ['OpenWater', 'Águas abertas', '50m']] as const).map(([type, label, size]) => {
                const active = draft.type === type && (type === 'OpenWater' || draft.poolSize === size);
                return (
                  <button key={label} type="button" aria-pressed={active} onClick={() => setDraft({ ...draft, type, poolSize: size })}
                    className={`px-3 py-2 rounded-xl text-xs font-black border ${active ? 'bg-primary border-primary text-white' : 'border-white/10 text-slate-300'}`}>
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-2">
            <p className={labelClass}>Prioridade</p>
            <div className="flex gap-2">
              {(['A', 'B', 'C'] as const).map((p) => (
                <button key={p} type="button" aria-pressed={draft.priority === p} onClick={() => setDraft({ ...draft, priority: p })}
                  className={`w-12 py-2 rounded-xl text-sm font-black border ${draft.priority === p ? PRIORITY_STYLE[p] : 'border-white/10 text-slate-400'}`}>
                  {p}
                </button>
              ))}
            </div>
            <p className="text-[12px] text-slate-500">{PRIORITY_HELP}</p>
          </div>
          <div className="space-y-2 md:col-span-2">
            <p className={labelClass}>Categorias (opcional, vazio = todas)</p>
            <div className="flex flex-wrap gap-2">
              {MOCK_GROUPS.map((g) => (
                <button key={g.id} type="button" aria-pressed={draft.categoryIds.includes(g.id)} onClick={() => toggleCategory(g.id)}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-black border ${draft.categoryIds.includes(g.id) ? 'bg-primary/20 border-primary text-primary' : 'border-white/10 text-slate-400'}`}>
                  {g.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && <p role="alert" className="text-sm font-bold text-red-300">{error}</p>}
        <button type="submit" disabled={busy} className={primaryBtn}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} {editing ? 'Salvar alterações' : 'Criar competição'}
        </button>
      </form>
    );
  };

  const renderResults = (c: TeamCompetition) => {
    // Agrupa por prova e ordena pelo tempo
    const byEvent = new Map<string, CompetitionResult[]>();
    c.results.forEach((r) => byEvent.set(r.event, [...(byEvent.get(r.event) || []), r]));
    const events = eventsFor(c).filter((e) => byEvent.has(e)).concat([...byEvent.keys()].filter((e) => !eventsFor(c).includes(e)));
    const started = c.startDate <= today;
    const athletes = athletesFor(c);

    return (
      <div className="border-t border-white/5 pt-4 space-y-4">
        {c.results.length === 0 ? (
          <p className="text-sm text-slate-500 italic">Nenhum resultado lançado.</p>
        ) : (
          <div className="space-y-3">
            {events.map((ev) => (
              <div key={ev} className="bg-slate-950/60 border border-white/5 rounded-xl p-3">
                <p className="text-xs font-black text-primary uppercase tracking-widest mb-2">{ev}</p>
                <ul className="space-y-1">
                  {[...(byEvent.get(ev) || [])].sort((a, b) => timeToSeconds(a.time) - timeToSeconds(b.time)).map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-slate-200 font-bold truncate">{r.athleteName}</span>
                      <span className="flex items-center gap-3">
                        <span className="font-mono font-black text-white">{r.time}</span>
                        {isCoach && (
                          <button type="button" onClick={() => setDeleteTarget({ kind: 'result', comp: c, result: r })} aria-label={`Apagar resultado de ${r.athleteName} em ${ev}`} className="text-slate-500 hover:text-red-400">
                            <Trash2 size={14} />
                          </button>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {isCoach && (
          started ? (
            <div className="space-y-3">
              {rows.map((r, i) => (
                <div key={r.key} className="grid grid-cols-1 md:grid-cols-[2fr_2fr_1fr_auto] gap-2 items-end">
                  <div className="space-y-1">
                    <label htmlFor={`ath-${r.key}`} className={labelClass}>Atleta {i + 1}</label>
                    <select id={`ath-${r.key}`} value={r.athleteId} onChange={(e) => updateRow(r.key, 'athleteId', e.target.value)} className={inputClass}>
                      <option value="">Escolha...</option>
                      {athletes.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor={`ev-${r.key}`} className={labelClass}>Prova</label>
                    <select id={`ev-${r.key}`} value={r.event} onChange={(e) => updateRow(r.key, 'event', e.target.value)} className={inputClass}>
                      <option value="">Escolha...</option>
                      {eventsFor(c).map((ev) => <option key={ev} value={ev}>{ev}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor={`tm-${r.key}`} className={labelClass}>Tempo</label>
                    <input id={`tm-${r.key}`} inputMode="numeric" value={r.time} onChange={(e) => updateRow(r.key, 'time', e.target.value)} placeholder="00:56.45" className={`${inputClass} font-mono`} />
                  </div>
                  <button type="button" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} aria-label="Tirar esta linha" className={`${ghostBtn} justify-center h-[46px]`}><X size={14} /></button>
                </div>
              ))}
              {athletes.length === 0 && <p className="text-sm text-amber-300">Nenhum atleta da equipe {c.categoryIds.length > 0 ? 'nas categorias marcadas' : ''}.</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setRows([...rows, newRow()])} className={ghostBtn}><Plus size={14} /> Adicionar resultado</button>
                {rows.length > 0 && (
                  <button type="button" disabled={busy} onClick={() => saveRows(c)} className={primaryBtn}>
                    {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Salvar {rows.length} resultado(s)
                  </button>
                )}
              </div>
              <p className="text-[12px] text-slate-500">Digite os 6 números do tempo na ordem: 005645 vira 00:56.45. Para corrigir um resultado, apague e lance de novo.</p>
            </div>
          ) : (
            <p className="text-sm text-slate-500">Os resultados podem ser lançados a partir do primeiro dia da competição.</p>
          )
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in pb-20">
      <div className="bg-surface border border-white/5 p-6 rounded-xl flex flex-col md:flex-row justify-between items-center gap-4 shadow-xl">
        <div className="flex items-center">
          <div className="p-3 bg-primary/10 rounded-xl mr-4 border border-primary/20"><Trophy className="text-primary" size={24} /></div>
          <div>
            <h2 className="text-2xl font-black text-white italic uppercase tracking-tight">Competições</h2>
            <p className="text-slate-500 text-xs font-mono uppercase tracking-widest">Calendário e resultados da equipe</p>
          </div>
        </div>
        {isCoach && !draft && (
          <button onClick={openNew} disabled={teams.length === 0} className={primaryBtn}><Plus size={16} /> Nova competição</button>
        )}
      </div>

      {isCoach && teams.length === 0 && <p className="text-sm text-amber-300">Crie uma equipe na aba Equipe para cadastrar competições.</p>}
      {notice && <p role="status" className="text-sm font-bold text-emerald-300">{notice}</p>}
      {error && !draft && <p role="alert" className="text-sm font-bold text-red-300">{error}</p>}

      {draft ? renderForm() : (
        <>
          <div className="flex space-x-1 bg-white/5 p-1 rounded-xl w-fit border border-white/5">
            <button onClick={() => setView('upcoming')} aria-pressed={view === 'upcoming'} className={`px-5 py-2 text-xs font-black uppercase rounded-lg ${view === 'upcoming' ? 'bg-primary text-white' : 'text-slate-400'}`}>Próximas</button>
            <button onClick={() => setView('past')} aria-pressed={view === 'past'} className={`px-5 py-2 text-xs font-black uppercase rounded-lg ${view === 'past' ? 'bg-primary text-white' : 'text-slate-400'}`}>Realizadas</button>
          </div>

          {list.length === 0 ? (
            <p className="text-sm text-slate-500 italic">
              {view === 'upcoming' ? 'Nenhuma competição marcada.' : 'Nenhuma competição realizada ainda.'}
              {!isCoach && ' O técnico cadastra as competições da equipe.'}
            </p>
          ) : (
            <div className="space-y-4">
              {list.map((c) => {
                const open = expandedId === c.id;
                return (
                  <div key={c.id} className="bg-surface border border-white/5 rounded-2xl p-5 shadow-xl space-y-3">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2 py-0.5 rounded-md text-[12px] font-black border ${PRIORITY_STYLE[c.priority]}`} title={PRIORITY_HELP}>{c.priority}</span>
                          <h3 className="text-base font-black text-white uppercase italic">{c.name}</h3>
                          {teamName(c.teamId) && <span className="text-[12px] text-slate-500">· {teamName(c.teamId)}</span>}
                          {c.startDate <= today && (c.endDate || c.startDate) >= today && (
                            <span className="px-2 py-0.5 rounded-md text-[12px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">Em andamento</span>
                          )}
                        </div>
                        <p className="text-sm text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
                          <span className="flex items-center gap-1"><CalendarDays size={14} /> {dateRange(c)}</span>
                          {c.location && <span className="flex items-center gap-1"><MapPin size={14} /> {c.location}</span>}
                          <span className="flex items-center gap-1"><Waves size={14} /> {c.type === 'OpenWater' ? 'Águas abertas' : `Piscina ${c.poolSize}`}</span>
                        </p>
                        {c.categoryIds.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {c.categoryIds.map((id) => <span key={id} className="px-2 py-0.5 rounded text-[12px] font-black bg-white/5 text-slate-400 border border-white/5">{categoryName(id)}</span>)}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button type="button" onClick={() => toggleExpand(c.id)} aria-expanded={open} className={ghostBtn}>
                          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />} Resultados ({c.results.length})
                        </button>
                        {isCoach && (
                          <>
                            <button type="button" onClick={() => openEdit(c)} className={ghostBtn}><Pencil size={14} /> Editar</button>
                            <button type="button" onClick={() => setDeleteTarget({ kind: 'competition', comp: c })} className={`${ghostBtn} text-red-300`}><Trash2 size={14} /> Apagar</button>
                          </>
                        )}
                      </div>
                    </div>
                    {open && renderResults(c)}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="del-title" className="bg-surface border border-white/10 rounded-3xl p-6 md:p-8 w-full max-w-md shadow-2xl space-y-4">
            <h3 id="del-title" className="text-lg font-black text-white uppercase italic tracking-widest">
              {deleteTarget.kind === 'competition' ? 'Apagar competição' : 'Apagar resultado'}
            </h3>
            <p className="text-sm text-slate-300">
              {deleteTarget.kind === 'competition'
                ? <>Apagar <strong className="text-white">{deleteTarget.comp.name}</strong>?</>
                : <>Apagar o resultado de <strong className="text-white">{deleteTarget.result.athleteName}</strong> em {deleteTarget.result.event} ({deleteTarget.result.time})?</>}
              {' '}
              {linkedTimes(deleteTarget).length > 0
                ? <>Isso também apaga <strong className="text-white">{linkedTimes(deleteTarget).length} tempo(s)</strong> da aba Tempos. Os recordes já registrados continuam.</>
                : 'Nenhum tempo ligado a ela na aba Tempos.'}
              {' '}Não dá para desfazer.
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setDeleteTarget(null)} className="flex-1 py-3 rounded-2xl border border-white/10 text-slate-200 font-black text-xs uppercase tracking-widest hover:bg-white/5">Cancelar</button>
              <button type="button" disabled={busy} onClick={confirmDelete} className="flex-1 py-3 rounded-2xl bg-red-600 text-white font-black text-xs uppercase tracking-widest hover:bg-red-500 disabled:opacity-50">
                {busy ? 'Apagando...' : 'Apagar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Competitions;
