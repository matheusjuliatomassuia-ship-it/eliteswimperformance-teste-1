import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Waves, Dumbbell, Activity, ShieldPlus, Plus, Trash2, X, ChevronLeft, ChevronRight, Calendar,
  Clock, Users, User, Layers, Pencil, CalendarX, UserCog, Loader2, CheckCircle2, XCircle, CircleDashed, Repeat,
} from 'lucide-react';
import { PoolSet, PoolIntensity, PoolEquipment, PoolWorkoutStructure } from '../../types';
import { CoachTeam, loadCoachTeams } from '../data/teams';
import {
  TrainingPlan, PlanInput, PlanKind, PlanCategory, GymExerciseItem, SessionFeedback, AthleteContext,
  PLAN_KINDS, PLAN_CATEGORIES, WEEKDAY_LABELS,
  loadPlans, loadFeedback, createPlan, updatePlan, deletePlan, endPlan, setAthleteDays,
  todayStr, addDays, weekdayOf, formatDateBr, isSingleDay, poolVolume, planOccursOn, sessionLoad, plannedLoad,
  exerciseResults, loadHistory, formatKg,
} from '../data/trainingPlans';

// O plano cai nesse dia? (pelo período e pelos dias do plano ou de algum ajuste individual)
const scheduleIncludes = (p: TrainingPlan, date: string) => {
  if (date < p.startDate || (p.endDate && date > p.endDate)) return false;
  const day = weekdayOf(date);
  return p.weekdays.includes(day) || Object.values(p.overrides).some((days) => days.includes(day));
};

// Materiais da série (aceita treinos antigos que só tinham "equipment")
const setMaterials = (s: PoolSet): PoolEquipment[] =>
  s.equipmentList ?? [s.equipment, s.equipment2, s.equipment3].filter((m): m is PoolEquipment => !!m && m !== 'Sem material');

// ── Constantes ───────────────────────────────────────────────────────

const POOL_INTENSITIES: PoolIntensity[] = ['A0', 'A1', 'A2', 'A3', 'AN1', 'AN2', 'AN3', 'AA'];
const POOL_EQUIPMENT: PoolEquipment[] = [
  'Sem material', 'Pé de pato', 'Snorkel', 'Palmar P', 'Palmar M', 'Palmar G', 'Flutuador', 'Prancha', 'Paraquedas', 'Elástico',
];
const POOL_SECTIONS: { key: keyof PoolWorkoutStructure; label: string }[] = [
  { key: 'warmUp', label: 'Aquecimento' },
  { key: 'preSet', label: 'Pré-série' },
  { key: 'mainSet', label: 'Principal' },
  { key: 'coolDown', label: 'Soltura' },
];
const KIND_ICON: Record<PlanKind, React.ElementType> = {
  'Natação': Waves,
  'Musculação': Dumbbell,
  'Preparação Física': Activity,
  'Preventivo': ShieldPlus,
};
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

const newId = () => Math.random().toString(36).slice(2, 10);
const emptyPool = (): PoolWorkoutStructure => ({ warmUp: [], preSet: [], mainSet: [], coolDown: [] });

const inputClass =
  'w-full p-3 bg-slate-950 border border-white/10 rounded-xl font-bold text-white text-sm outline-none focus:ring-2 focus:ring-primary';
const labelClass = 'text-[12px] font-black text-slate-400 uppercase tracking-widest';
const primaryBtn =
  'flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-widest hover:bg-sky-600 disabled:opacity-50 disabled:cursor-not-allowed';
const ghostBtn =
  'flex items-center gap-1 px-3 py-2 rounded-lg border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/5 disabled:opacity-50';

// ── Formulário (estado de edição) ────────────────────────────────────

interface PlanDraft {
  kind: PlanKind;
  title: string;
  category: PlanCategory | '';
  targetMode: 'team' | 'group' | 'athlete';
  targetGroupId: string;
  targetAthleteId: string;
  repeat: boolean;
  date: string;          // um dia só
  weekdays: number[];    // repetir
  startDate: string;
  endDate: string;       // vazio = sem data final
  startTime: string;     // HH:MM ou vazio
  plannedMinutes: string;
  plannedRpe: string;    // PSE prevista (0 a 10) ou vazio
  pool: PoolWorkoutStructure;
  exercises: GymExerciseItem[];
  description: string;
  videoUrl: string;
}

const draftFromPlan = (p: TrainingPlan): PlanDraft => ({
  kind: p.kind,
  title: p.title,
  category: p.category || '',
  targetMode: p.targetAthleteId ? 'athlete' : p.targetGroupId ? 'group' : 'team',
  targetGroupId: p.targetGroupId || '',
  targetAthleteId: p.targetAthleteId || '',
  repeat: !isSingleDay(p),
  date: p.startDate,
  weekdays: p.weekdays,
  startDate: p.startDate,
  endDate: p.endDate || '',
  startTime: p.startTime || '',
  plannedMinutes: p.plannedMinutes ? String(p.plannedMinutes) : '',
  plannedRpe: p.content.plannedRpe != null ? String(p.content.plannedRpe) : '',
  pool: p.content.pool || emptyPool(),
  exercises: p.content.exercises || [],
  description: p.content.description || '',
  videoUrl: p.videoUrl || '',
});

const newDraft = (date: string): PlanDraft => ({
  kind: 'Natação',
  title: '',
  category: 'Ordinário',
  targetMode: 'team',
  targetGroupId: '',
  targetAthleteId: '',
  repeat: false,
  date,
  weekdays: [weekdayOf(date)],
  startDate: date,
  endDate: '',
  startTime: '',
  plannedMinutes: '',
  plannedRpe: '',
  pool: emptyPool(),
  exercises: [],
  description: '',
  videoUrl: '',
});

// Transforma o formulário no formato salvo no banco (ou devolve uma mensagem de erro)
function draftToInput(d: PlanDraft, teamId: string): PlanInput | string {
  if (d.targetMode === 'group' && !d.targetGroupId) return 'Escolha o grupo.';
  if (d.targetMode === 'athlete' && !d.targetAthleteId) return 'Escolha o atleta.';
  if (d.repeat) {
    if (d.weekdays.length === 0) return 'Marque pelo menos um dia da semana.';
    if (!d.startDate) return 'Informe a data de início.';
    if (d.endDate && d.endDate < d.startDate) return 'A data final não pode ser antes do início.';
  } else if (!d.date) {
    return 'Informe a data do treino.';
  }
  const minutes = d.plannedMinutes ? Number(d.plannedMinutes) : null;
  if (minutes !== null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 600)) {
    return 'A duração prevista deve ser um número de minutos entre 1 e 600.';
  }
  const plannedRpe = d.plannedRpe !== '' ? Number(d.plannedRpe) : undefined;
  if (plannedRpe !== undefined && (!Number.isInteger(plannedRpe) || plannedRpe < 0 || plannedRpe > 10)) {
    return 'A PSE prevista deve ser um número inteiro de 0 a 10.';
  }
  const base =
    d.kind === 'Natação'
      ? { pool: d.pool, description: d.description || undefined }
      : d.kind === 'Musculação'
        ? { exercises: d.exercises.filter((e) => e.name.trim()), description: d.description || undefined }
        : { description: d.description };
  const content = plannedRpe !== undefined ? { ...base, plannedRpe } : base;

  return {
    teamId,
    targetGroupId: d.targetMode === 'group' ? d.targetGroupId : null,
    targetAthleteId: d.targetMode === 'athlete' ? d.targetAthleteId : null,
    kind: d.kind,
    category: (d.category || null) as PlanCategory | null,
    title: d.title.trim() || d.kind,
    startDate: d.repeat ? d.startDate : d.date,
    endDate: d.repeat ? d.endDate || null : d.date,
    weekdays: d.repeat ? [...d.weekdays].sort() : [weekdayOf(d.date)],
    startTime: d.startTime || null,
    plannedMinutes: minutes,
    plannedVolumeM: d.kind === 'Natação' ? poolVolume(d.pool) || null : null,
    content,
    videoUrl: d.videoUrl.trim() || null,
  };
}

// ── Pequenos componentes ─────────────────────────────────────────────

// Pesos da academia numa resposta: peso do dia, comparação e as mudanças ao longo do tempo
const CoachLoads: React.FC<{ plan: TrainingPlan; answer: SessionFeedback; history: SessionFeedback[] }> = ({ plan, answer, history }) => {
  const results = exerciseResults(plan, answer, history).filter((r) => r.kg != null);
  if (results.length === 0) return null;
  return (
    <ul className="w-full space-y-1 pl-1">
      {results.map((r) => {
        const steps = loadHistory(history, answer.athleteId, r.name, answer.sessionDate);
        return (
          <li key={r.name} className="text-[12px] text-slate-300">
            <strong className="text-white">{r.name}</strong> {formatKg(r.kg!)}
            {r.reps ? <span className="text-slate-500"> × {r.reps}</span> : null}
            {r.same ? <span className="text-slate-500"> · igual à última vez</span>
              : r.previousKg == null ? <span className="text-slate-500"> · primeiro registro</span>
              : r.previousKg !== r.kg ? <span className={r.kg! > r.previousKg ? 'text-emerald-300' : 'text-amber-300'}> · {r.kg! > r.previousKg ? 'subiu' : 'baixou'} (antes {formatKg(r.previousKg)})</span>
              : null}
            {steps.length > 1 && (
              <span className="text-slate-500"> · evolução: {steps.map((s) => `${s.kg.toLocaleString('pt-BR')} (${formatDateBr(s.date).slice(0, 5)})`).join(' → ')}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
};

const WeekdayPicker: React.FC<{ value: number[]; onChange: (v: number[]) => void; disabled?: boolean }> = ({ value, onChange, disabled }) => (
  <div className="flex flex-wrap gap-2">
    {WEEKDAY_LABELS.map((label, day) => {
      const on = value.includes(day);
      return (
        <button
          key={day}
          type="button"
          disabled={disabled}
          aria-pressed={on}
          onClick={() => onChange(on ? value.filter((d) => d !== day) : [...value, day])}
          className={`w-12 py-2 rounded-lg text-xs font-black border transition-all ${
            on ? 'bg-primary border-primary text-white' : 'border-white/10 text-slate-400 hover:text-white'
          }`}
        >
          {label}
        </button>
      );
    })}
  </div>
);

const TimePicker: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => {
  const [h, m] = value ? value.split(':') : ['', ''];
  const selectClass = 'p-3 bg-slate-950 border border-white/10 rounded-xl font-black text-white text-sm font-mono';
  return (
    <div className="flex items-center gap-2">
      <select aria-label="Hora" value={h} onChange={(e) => onChange(e.target.value ? `${e.target.value}:${m || '00'}` : '')} className={selectClass}>
        <option value="">--</option>
        {HOURS.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
      <span className="font-black text-white">:</span>
      <select aria-label="Minuto" value={m} disabled={!h} onChange={(e) => onChange(`${h}:${e.target.value}`)} className={selectClass}>
        {!h && <option value="">--</option>}
        {MINUTES.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
    </div>
  );
};

// ── Componente principal ─────────────────────────────────────────────

interface TrainingPlannerProps {
  coachId: string;
}

const TrainingPlanner: React.FC<TrainingPlannerProps> = ({ coachId }) => {
  const [teams, setTeams] = useState<CoachTeam[]>([]);
  const [plans, setPlans] = useState<TrainingPlan[]>([]);
  const [feedback, setFeedback] = useState<SessionFeedback[]>([]);
  const [teamId, setTeamId] = useState<string>('');
  const [date, setDate] = useState(todayStr());
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);

  const [draft, setDraft] = useState<PlanDraft | null>(null);       // formulário aberto
  const [editingId, setEditingId] = useState<string | null>(null);  // null = treino novo
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [overridePlan, setOverridePlan] = useState<TrainingPlan | null>(null);
  const [endingPlan, setEndingPlan] = useState<TrainingPlan | null>(null);
  const [endDate, setEndDate] = useState(todayStr());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [t, p, f] = await Promise.all([loadCoachTeams(coachId), loadPlans(), loadFeedback()]);
    setTeams(t);
    setPlans(p);
    setFeedback(f);
    setTeamId((current) => (current && t.some((x) => x.id === current) ? current : t[0]?.id || ''));
    setIsLoading(false);
  }, [coachId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const team = teams.find((t) => t.id === teamId) || null;

  // Contexto de cada atleta da equipe (para saber quem tem cada treino em cada dia)
  const athleteContexts = useMemo<AthleteContext[]>(() => {
    if (!team) return [];
    return team.athletes.map((a) => ({
      athleteId: a.id,
      teamIds: new Set([team.id]),
      groupIds: new Set(team.groups.filter((g) => g.athleteIds.includes(a.id)).map((g) => g.id)),
    }));
  }, [team]);

  const athleteName = (id: string) => team?.athletes.find((a) => a.id === id)?.name || 'Atleta';
  const groupName = (id: string | null) => team?.groups.find((g) => g.id === id)?.name || 'Grupo';

  const targetLabel = (p: TrainingPlan) =>
    p.targetAthleteId ? athleteName(p.targetAthleteId) : p.targetGroupId ? `Grupo ${groupName(p.targetGroupId)}` : 'Equipe toda';

  const scheduleLabel = (p: TrainingPlan) =>
    isSingleDay(p)
      ? `Um dia só (${formatDateBr(p.startDate)})`
      : `${p.weekdays.map((d) => WEEKDAY_LABELS[d]).join(', ')} · de ${formatDateBr(p.startDate)} ${p.endDate ? `até ${formatDateBr(p.endDate)}` : 'sem data final'}`;

  // Treinos que acontecem no dia escolhido para pelo menos um atleta (ou de um dia só nesse dia)
  const plansOfDay = useMemo(() => {
    if (!team) return [];
    return plans
      .filter((p) => p.teamId === team.id)
      .filter((p) => scheduleIncludes(p, date))
      .sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));
  }, [plans, team, date, athleteContexts]);

  const repeatingPlans = useMemo(
    () => plans.filter((p) => p.teamId === teamId && !isSingleDay(p) && (!p.endDate || p.endDate >= todayStr())),
    [plans, teamId],
  );

  // Quem tem esse treino no dia e o que cada um respondeu
  const answersFor = (p: TrainingPlan) =>
    athleteContexts
      .filter((ctx) => planOccursOn(p, ctx, date))
      .map((ctx) => ({
        athleteId: ctx.athleteId,
        answer: feedback.find((f) => f.planId === p.id && f.athleteId === ctx.athleteId && f.sessionDate === date),
      }));

  const run = async (action: () => Promise<string | null>, okText?: string) => {
    setIsBusy(true);
    setMessage(null);
    const error = await action();
    await reload();
    setIsBusy(false);
    if (error) setMessage({ type: 'error', text: error });
    else if (okText) setMessage({ type: 'ok', text: okText });
    return !error;
  };

  const handleSave = async () => {
    if (!draft || !team) return;
    const input = draftToInput(draft, team.id);
    if (typeof input === 'string') {
      setMessage({ type: 'error', text: input });
      return;
    }
    const ok = await run(
      () => (editingId ? updatePlan(editingId, input) : createPlan(input)),
      editingId ? 'Treino atualizado.' : 'Treino publicado para os atletas.',
    );
    if (ok) {
      setDraft(null);
      setEditingId(null);
    }
  };

  // ── Edição do conteúdo ──

  const updateDraft = (patch: Partial<PlanDraft>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  const addSet = (section: keyof PoolWorkoutStructure) =>
    setDraft((d) => {
      if (!d) return d;
      const set: PoolSet = { id: newId(), description: '', distance: 0, intensity: 'A1', interval: '', equipment: 'Sem material' };
      return { ...d, pool: { ...d.pool, [section]: [...d.pool[section], set] } };
    });

  const updateSet = (section: keyof PoolWorkoutStructure, id: string, patch: Partial<PoolSet>) =>
    setDraft((d) =>
      d ? { ...d, pool: { ...d.pool, [section]: d.pool[section].map((s) => (s.id === id ? { ...s, ...patch } : s)) } } : d,
    );

  const removeSet = (section: keyof PoolWorkoutStructure, id: string) =>
    setDraft((d) => (d ? { ...d, pool: { ...d.pool, [section]: d.pool[section].filter((s) => s.id !== id) } } : d));

  const addExercise = () =>
    setDraft((d) =>
      d ? { ...d, exercises: [...d.exercises, { id: newId(), name: '', sets: '', reps: '', rest: '', notes: '' }] } : d,
    );

  const updateExercise = (id: string, patch: Partial<GymExerciseItem>) =>
    setDraft((d) => (d ? { ...d, exercises: d.exercises.map((e) => (e.id === id ? { ...e, ...patch } : e)) } : d));

  const removeExercise = (id: string) =>
    setDraft((d) => (d ? { ...d, exercises: d.exercises.filter((e) => e.id !== id) } : d));

  // ── Telas ──

  if (isLoading) {
    return (
      <div className="hud-card p-8 rounded-2xl border border-white/5 flex items-center gap-3 text-slate-400 text-sm">
        <Loader2 size={18} className="animate-spin" /> Carregando treinos...
      </div>
    );
  }

  if (!team) {
    return (
      <div className="hud-card p-8 rounded-2xl border border-white/5 text-slate-300 text-sm">
        Você ainda não tem equipes. Crie uma na aba <strong>Equipe</strong> e depois volte aqui para montar os treinos.
      </div>
    );
  }

  const messageBox = message && (
    <p
      role="status"
      className={`text-sm font-bold px-4 py-3 rounded-xl border ${
        message.type === 'error'
          ? 'text-red-300 bg-red-500/10 border-red-500/30'
          : 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30'
      }`}
    >
      {message.text}
    </p>
  );

  // ── Formulário de criar/editar ──
  if (draft) {
    const volume = poolVolume(draft.pool);
    const hasAnswers = editingId ? feedback.some((f) => f.planId === editingId) : false;
    return (
      <div className="hud-card p-6 md:p-8 rounded-2xl border border-white/5 space-y-8 pb-12">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-black text-white italic uppercase tracking-widest">
            {editingId ? 'Editar treino' : 'Novo treino'} · {team.name}
          </h3>
          <button type="button" aria-label="Fechar" onClick={() => { setDraft(null); setEditingId(null); setMessage(null); }} className="p-2 rounded-lg hover:bg-white/5 text-slate-400">
            <X size={20} />
          </button>
        </div>

        {messageBox}

        {/* Tipo */}
        <section className="space-y-3">
          <p className={labelClass}>Tipo de treino</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {PLAN_KINDS.map((k) => {
              const Icon = KIND_ICON[k];
              return (
                <button
                  key={k}
                  type="button"
                  disabled={!!editingId}
                  onClick={() => updateDraft({ kind: k })}
                  className={`flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-black uppercase border transition-all disabled:cursor-not-allowed ${
                    draft.kind === k ? 'bg-primary border-primary text-white' : 'border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon size={16} /> {k}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="plan-title" className={labelClass}>Título (opcional)</label>
              <input id="plan-title" className={inputClass} value={draft.title} onChange={(e) => updateDraft({ title: e.target.value })} placeholder={`Ex.: ${draft.kind === 'Musculação' ? 'Academia A' : draft.kind === 'Natação' ? 'Velocidade' : draft.kind}`} />
            </div>
            <div className="space-y-1">
              <label htmlFor="plan-category" className={labelClass}>Categoria</label>
              <select id="plan-category" className={inputClass} value={draft.category} onChange={(e) => updateDraft({ category: e.target.value as PlanCategory })}>
                <option value="">Sem categoria</option>
                {PLAN_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
        </section>

        {/* Para quem */}
        <section className="space-y-3">
          <p className={labelClass}>Para quem</p>
          <div className="flex flex-wrap gap-2">
            {([
              ['team', 'Equipe toda', Users],
              ['group', 'Um grupo', Layers],
              ['athlete', 'Um atleta', User],
            ] as const).map(([mode, label, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => updateDraft({ targetMode: mode })}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black border ${
                  draft.targetMode === mode ? 'bg-primary border-primary text-white' : 'border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>
          {draft.targetMode === 'group' && (
            team.groups.length === 0 ? (
              <p className="text-xs text-amber-300">Esta equipe ainda não tem grupos. Crie na aba Equipe.</p>
            ) : (
              <select aria-label="Grupo" className={inputClass} value={draft.targetGroupId} onChange={(e) => updateDraft({ targetGroupId: e.target.value })}>
                <option value="">Escolha o grupo</option>
                {team.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            )
          )}
          {draft.targetMode === 'athlete' && (
            <select aria-label="Atleta" className={inputClass} value={draft.targetAthleteId} onChange={(e) => updateDraft({ targetAthleteId: e.target.value })}>
              <option value="">Escolha o atleta</option>
              {team.athletes.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          )}
        </section>

        {/* Quando */}
        <section className="space-y-3">
          <p className={labelClass}>Quando</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => updateDraft({ repeat: false })} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black border ${!draft.repeat ? 'bg-primary border-primary text-white' : 'border-white/10 text-slate-400'}`}>
              <Calendar size={14} /> Um dia só
            </button>
            <button type="button" onClick={() => updateDraft({ repeat: true })} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black border ${draft.repeat ? 'bg-primary border-primary text-white' : 'border-white/10 text-slate-400'}`}>
              <Repeat size={14} /> Repetir toda semana
            </button>
          </div>
          {!draft.repeat ? (
            <div className="max-w-xs space-y-1">
              <label htmlFor="plan-date" className={labelClass}>Data</label>
              <input id="plan-date" type="date" className={inputClass} value={draft.date} onChange={(e) => updateDraft({ date: e.target.value })} />
            </div>
          ) : (
            <div className="space-y-4">
              <WeekdayPicker value={draft.weekdays} onChange={(v) => updateDraft({ weekdays: v })} />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-xl">
                <div className="space-y-1">
                  <label htmlFor="plan-start" className={labelClass}>Começa em</label>
                  <input id="plan-start" type="date" className={inputClass} value={draft.startDate} onChange={(e) => updateDraft({ startDate: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <label htmlFor="plan-end" className={labelClass}>Termina em (vazio = sem data final)</label>
                  <input id="plan-end" type="date" className={inputClass} value={draft.endDate} onChange={(e) => updateDraft({ endDate: e.target.value })} />
                </div>
              </div>
              <p className="text-xs text-slate-500">Ex.: academia às terças e quintas por 2 meses. Depois de criar, use <strong>Ajuste individual</strong> se algum atleta fizer em outros dias.</p>
            </div>
          )}
          <div className="flex flex-wrap gap-6 pt-2">
            <div className="space-y-1">
              <p className={labelClass}>Horário (opcional)</p>
              <TimePicker value={draft.startTime} onChange={(v) => updateDraft({ startTime: v })} />
            </div>
            <div className="space-y-1">
              <label htmlFor="plan-minutes" className={labelClass}>Duração prevista (min)</label>
              <input id="plan-minutes" type="number" min={1} max={600} inputMode="numeric" className={`${inputClass} w-32`} value={draft.plannedMinutes} onChange={(e) => updateDraft({ plannedMinutes: e.target.value })} placeholder="90" />
            </div>
            <div className="space-y-1">
              <label htmlFor="plan-rpe" className={labelClass}>PSE prevista (0 a 10, opcional)</label>
              <input id="plan-rpe" type="number" min={0} max={10} step={1} inputMode="numeric" className={`${inputClass} w-32`} value={draft.plannedRpe} onChange={(e) => updateDraft({ plannedRpe: e.target.value })} placeholder="6" />
            </div>
          </div>
          <p className="text-[12px] text-slate-400">
            A PSE prevista é o esforço que você planeja para este treino. Com a duração, ela forma a <strong className="text-slate-200">meta de carga</strong> (minutos × PSE)
            {draft.plannedMinutes && draft.plannedRpe !== '' && Number(draft.plannedRpe) >= 0 && Number(draft.plannedRpe) <= 10
              ? <>: <strong className="text-primary">{Number(draft.plannedMinutes) * Number(draft.plannedRpe)}</strong></>
              : ''}
            , que o Monitoramento compara com a carga que os atletas informam. O atleta não vê a PSE prevista.
          </p>
        </section>

        {/* Conteúdo */}
        <section className="space-y-4">
          <p className={labelClass}>Conteúdo do treino</p>

          {draft.kind === 'Natação' && (
            <div className="space-y-6">
              {POOL_SECTIONS.map(({ key, label }) => (
                <div key={key} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-black text-primary uppercase italic">{label}</p>
                    <button type="button" onClick={() => addSet(key)} className={ghostBtn}><Plus size={14} /> Adicionar série</button>
                  </div>
                  {draft.pool[key].map((s) => (
                    <div key={s.id} className="grid grid-cols-2 md:grid-cols-12 gap-2 items-center bg-slate-950/60 p-3 rounded-xl border border-white/5">
                      <input aria-label="Descrição da série" className={`${inputClass} col-span-2 md:col-span-4`} placeholder="Ex.: 4x100 crawl" value={s.description} onChange={(e) => updateSet(key, s.id, { description: e.target.value })} />
                      <input aria-label="Metros" type="number" min={0} inputMode="numeric" className={`${inputClass} md:col-span-2`} placeholder="Metros" value={s.distance || ''} onChange={(e) => updateSet(key, s.id, { distance: Number(e.target.value) || 0 })} />
                      <select aria-label="Zona" className={`${inputClass} md:col-span-2`} value={s.intensity} onChange={(e) => updateSet(key, s.id, { intensity: e.target.value as PoolIntensity })}>
                        {POOL_INTENSITIES.map((z) => <option key={z} value={z}>{z}</option>)}
                      </select>
                      <input aria-label="Intervalo" className={`${inputClass} md:col-span-1`} placeholder="1:30" value={s.interval} onChange={(e) => updateSet(key, s.id, { interval: e.target.value })} />
                      <span className="md:col-span-2 text-[12px] text-slate-400 font-bold">
                        {setMaterials(s).length === 0 ? 'Sem material' : setMaterials(s).join(' + ')}
                      </span>
                      <button type="button" aria-label="Remover série" onClick={() => removeSet(key, s.id)} className="justify-self-end p-2 rounded-lg text-slate-400 hover:text-red-300 hover:bg-red-500/10">
                        <Trash2 size={16} />
                      </button>
                      {/* Materiais: clique para ligar/desligar, quantos forem usados na série */}
                      <div className="col-span-2 md:col-span-12 flex flex-wrap gap-1.5" role="group" aria-label="Materiais da série">
                        {POOL_EQUIPMENT.filter((m) => m !== 'Sem material').map((m) => {
                          const current = setMaterials(s);
                          const on = current.includes(m);
                          const next = on ? current.filter((x) => x !== m) : [...current, m];
                          return (
                            <button
                              key={m}
                              type="button"
                              aria-pressed={on}
                              onClick={() => updateSet(key, s.id, { equipmentList: next, equipment: next[0] || 'Sem material', equipment2: next[1], equipment3: next[2] })}
                              className={`px-2.5 py-1 rounded-lg text-[12px] font-bold border transition-all ${on ? 'bg-primary/20 border-primary text-white' : 'border-white/10 text-slate-500 hover:text-slate-200'}`}
                            >
                              {on ? '✓ ' : ''}{m}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
              <p className="text-sm font-black text-white">Metragem total: {volume.toLocaleString('pt-BR')} m</p>
            </div>
          )}

          {draft.kind === 'Musculação' && (
            <div className="space-y-2">
              {draft.exercises.map((ex) => (
                <div key={ex.id} className="grid grid-cols-2 md:grid-cols-12 gap-2 items-center bg-slate-950/60 p-3 rounded-xl border border-white/5">
                  <input aria-label="Exercício" className={`${inputClass} col-span-2 md:col-span-3`} placeholder="Exercício (ex.: Agachamento)" value={ex.name} onChange={(e) => updateExercise(ex.id, { name: e.target.value })} />
                  <input aria-label="Séries" className={`${inputClass} md:col-span-1`} placeholder="Séries" value={ex.sets} onChange={(e) => updateExercise(ex.id, { sets: e.target.value })} />
                  <input aria-label="Repetições" className={`${inputClass} md:col-span-1`} placeholder="Reps" value={ex.reps} onChange={(e) => updateExercise(ex.id, { reps: e.target.value })} />
                  <input aria-label="Descanso" className={`${inputClass} md:col-span-1`} placeholder="Desc." value={ex.rest} onChange={(e) => updateExercise(ex.id, { rest: e.target.value })} />
                  <input aria-label="Observação" className={`${inputClass} col-span-2 md:col-span-3`} placeholder="Observação" value={ex.notes} onChange={(e) => updateExercise(ex.id, { notes: e.target.value })} />
                  <input aria-label="Link do vídeo" className={`${inputClass} md:col-span-2`} placeholder="Link do vídeo" value={ex.videoUrl || ''} onChange={(e) => updateExercise(ex.id, { videoUrl: e.target.value })} />
                  <button type="button" aria-label="Remover exercício" onClick={() => removeExercise(ex.id)} className="justify-self-end p-2 rounded-lg text-slate-400 hover:text-red-300 hover:bg-red-500/10">
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              <button type="button" onClick={addExercise} className={ghostBtn}><Plus size={14} /> Adicionar exercício</button>
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="plan-desc" className={labelClass}>
              {draft.kind === 'Natação' || draft.kind === 'Musculação' ? 'Observações gerais (opcional)' : 'Descrição do treino'}
            </label>
            <textarea id="plan-desc" rows={4} className={inputClass} value={draft.description} onChange={(e) => updateDraft({ description: e.target.value })} placeholder={draft.kind === 'Preventivo' ? 'Ex.: alongamento, ativação com elástico...' : ''} />
          </div>
          <div className="space-y-1">
            <label htmlFor="plan-video" className={labelClass}>Link de vídeo (opcional)</label>
            <input id="plan-video" className={inputClass} value={draft.videoUrl} onChange={(e) => updateDraft({ videoUrl: e.target.value })} placeholder="https://..." />
          </div>
        </section>

        {hasAnswers && (
          <p className="text-xs text-amber-300">Este treino já tem respostas. Você pode corrigir o conteúdo; as respostas dos atletas continuam guardadas.</p>
        )}

        <div className="flex gap-3">
          <button type="button" onClick={() => { setDraft(null); setEditingId(null); setMessage(null); }} className={ghostBtn}>Cancelar</button>
          <button type="button" disabled={isBusy} onClick={handleSave} className={`${primaryBtn} flex-1`}>
            {isBusy ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
            {editingId ? 'Salvar alterações' : 'Publicar treino'}
          </button>
        </div>
      </div>
    );
  }

  // ── Ajuste individual ──
  const overrideModal = overridePlan && (() => {
    const p = plans.find((x) => x.id === overridePlan.id) || overridePlan;
    const targeted = athleteContexts.filter((ctx) => {
      if (p.targetAthleteId) return p.targetAthleteId === ctx.athleteId;
      if (p.targetGroupId) return ctx.groupIds.has(p.targetGroupId);
      return true;
    });
    return (
      <div className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
        <div role="dialog" aria-modal="true" aria-labelledby="override-title" className="bg-surface border border-white/10 rounded-3xl p-6 md:p-8 w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-5">
          <div className="flex items-center justify-between">
            <h3 id="override-title" className="text-lg font-black text-white uppercase italic tracking-widest">Ajuste individual · {p.title}</h3>
            <button type="button" aria-label="Fechar" onClick={() => setOverridePlan(null)} className="p-2 rounded-lg hover:bg-white/5 text-slate-400"><X size={20} /></button>
          </div>
          <div className="text-sm text-slate-300 bg-slate-950 border border-white/5 rounded-2xl p-4 space-y-2">
            <p><strong className="text-white">Para que serve:</strong> use quando um atleta faz esta atividade em dias diferentes do resto.</p>
            <p>Exemplo: a academia é terça e quinta, mas um atleta, por causa da escola, faz segunda e quarta. Marque os dias só para ele. Se ele não faz esta atividade, desmarque todos os dias.</p>
            <p>Quem não tiver ajuste segue os dias do plano: <strong className="text-white">{p.weekdays.map((d) => WEEKDAY_LABELS[d]).join(', ')}</strong>.</p>
          </div>
          {messageBox}
          {targeted.length === 0 && (
            <p className="text-sm text-amber-300">
              {p.targetGroupId
                ? `O grupo ${groupName(p.targetGroupId)} não tem atletas. Coloque os atletas no grupo pela aba Equipe.`
                : 'Nenhum atleta recebe este treino. Confira se os atletas estão na equipe (aba Equipe).'}
            </p>
          )}
          <ul className="space-y-3">
            {targeted.map((ctx) => {
              const custom = p.overrides[ctx.athleteId];
              return (
                <li key={ctx.athleteId} className="p-4 rounded-xl bg-slate-950/60 border border-white/5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-black text-white text-sm">{athleteName(ctx.athleteId)}</span>
                    {custom ? (
                      <button type="button" disabled={isBusy} onClick={() => run(() => setAthleteDays(p.id, ctx.athleteId, null), 'Ajuste removido.')} className={ghostBtn}>
                        Voltar a seguir o plano
                      </button>
                    ) : (
                      <button type="button" disabled={isBusy} onClick={() => run(() => setAthleteDays(p.id, ctx.athleteId, p.weekdays))} className={ghostBtn}>
                        <UserCog size={14} /> Ajustar dias
                      </button>
                    )}
                  </div>
                  {custom ? (
                    <>
                      <WeekdayPicker value={custom} disabled={isBusy} onChange={(v) => run(() => setAthleteDays(p.id, ctx.athleteId, v.sort()))} />
                      {custom.length === 0 && <p className="text-xs text-amber-300">Sem dias marcados: este atleta não faz esta atividade.</p>}
                    </>
                  ) : (
                    <p className="text-xs text-slate-500">Segue o plano.</p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    );
  })();

  // ── Encerrar ──
  const endModal = endingPlan && (
    <div className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="end-title" className="bg-surface border border-white/10 rounded-3xl p-6 md:p-8 w-full max-w-md space-y-5">
        <h3 id="end-title" className="text-lg font-black text-white uppercase italic tracking-widest">Encerrar · {endingPlan.title}</h3>
        <p className="text-sm text-slate-300">O treino deixa de aparecer para os atletas <strong className="text-white">depois</strong> da data escolhida. As respostas já enviadas continuam guardadas.</p>
        <div className="space-y-1">
          <label htmlFor="end-date" className={labelClass}>Último dia do treino</label>
          <input id="end-date" type="date" className={inputClass} min={endingPlan.startDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
        <div className="flex gap-3">
          <button type="button" onClick={() => setEndingPlan(null)} className={`${ghostBtn} flex-1 justify-center`}>Cancelar</button>
          <button
            type="button"
            disabled={isBusy || !endDate || endDate < endingPlan.startDate}
            onClick={async () => {
              const ok = await run(() => endPlan(endingPlan.id, endDate), 'Treino encerrado.');
              if (ok) setEndingPlan(null);
            }}
            className={`${primaryBtn} flex-1`}
          >
            Encerrar
          </button>
        </div>
      </div>
    </div>
  );

  // ── Cartão de um treino ──
  const PlanCard: React.FC<{ p: TrainingPlan; showAnswers: boolean }> = ({ p, showAnswers }) => {
    const Icon = KIND_ICON[p.kind];
    const answers = showAnswers ? answersFor(p) : [];
    const answered = answers.filter((a) => a.answer).length;
    const hasFeedback = feedback.some((f) => f.planId === p.id);
    const expanded = expandedId === p.id;
    return (
      <li className="rounded-2xl bg-slate-950/60 border border-white/5 overflow-hidden">
        <div className="p-4 flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="p-2 rounded-lg bg-primary/15 text-primary"><Icon size={18} /></div>
            <div className="min-w-0">
              <p className="font-black text-white text-sm truncate">
                {p.startTime && <span className="text-primary mr-2"><Clock size={12} className="inline -mt-0.5" /> {p.startTime}</span>}
                {p.title} <span className="text-slate-500 font-bold">· {p.kind}</span>
              </p>
              <p className="text-xs text-slate-400 truncate">
                {targetLabel(p)} · {scheduleLabel(p)}
                {p.plannedMinutes ? ` · ${p.plannedMinutes} min` : ''}
                {plannedLoad(p) != null ? ` · meta ${plannedLoad(p)}` : ''}
                {p.plannedVolumeM ? ` · ${p.plannedVolumeM.toLocaleString('pt-BR')} m` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {showAnswers && (
              <button type="button" onClick={() => setExpandedId(expanded ? null : p.id)} className={ghostBtn} aria-expanded={expanded}>
                {answered}/{answers.length} responderam
              </button>
            )}
            <button type="button" onClick={() => { setEditingId(p.id); setDraft(draftFromPlan(p)); setMessage(null); }} className={ghostBtn}><Pencil size={14} /> Editar</button>
            {!isSingleDay(p) && (
              <>
                <button type="button" onClick={() => { setOverridePlan(p); setMessage(null); }} className={ghostBtn}><UserCog size={14} /> Ajuste individual</button>
                <button type="button" onClick={() => { setEndingPlan(p); setEndDate(todayStr() < p.startDate ? p.startDate : todayStr()); setMessage(null); }} className={ghostBtn}><CalendarX size={14} /> Encerrar</button>
              </>
            )}
            {!hasFeedback && (
              confirmDeleteId === p.id ? (
                <>
                  <button type="button" onClick={() => setConfirmDeleteId(null)} className={ghostBtn}>Cancelar</button>
                  <button type="button" disabled={isBusy} onClick={() => { setConfirmDeleteId(null); run(() => deletePlan(p.id), 'Treino apagado.'); }} className="px-3 py-2 rounded-lg text-xs font-black bg-red-600 text-white">Confirmar exclusão</button>
                </>
              ) : (
                <button type="button" onClick={() => setConfirmDeleteId(p.id)} className={`${ghostBtn} hover:text-red-300`}><Trash2 size={14} /> Apagar</button>
              )
            )}
          </div>
        </div>
        {showAnswers && expanded && (
          <ul className="border-t border-white/5 divide-y divide-white/5">
            {answers.length === 0 && (
              <li className="p-4 text-xs text-amber-300">
                {p.targetGroupId
                  ? `Ninguém tem este treino neste dia. O grupo ${groupName(p.targetGroupId)} está sem atletas? Confira na aba Equipe.`
                  : 'Nenhum atleta tem este treino neste dia.'}
              </li>
            )}
            {answers.map(({ athleteId, answer }) => (
              <li key={athleteId} className="px-4 py-3 flex flex-wrap items-center gap-3 text-sm">
                <span className="font-bold text-white w-48 truncate">{athleteName(athleteId)}</span>
                {!answer ? (
                  <span className="flex items-center gap-1 text-slate-500"><CircleDashed size={14} /> Ainda não respondeu</span>
                ) : answer.completed ? (
                  <span className="flex items-center gap-1 text-emerald-300">
                    <CheckCircle2 size={14} /> Fez · PSE {answer.rpe} · PSR {answer.psr ?? '—'} · {answer.actualMinutes} min · carga {sessionLoad(answer)}
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-amber-300">
                    <XCircle size={14} /> Não fez · {answer.skipReason}{answer.skipNote ? ` (${answer.skipNote})` : ''}
                  </span>
                )}
                {answer?.notes && <span className="text-xs text-slate-400 italic w-full md:w-auto">"{answer.notes}"</span>}
                {answer?.completed && <CoachLoads plan={p} answer={answer} history={feedback} />}
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };

  // ── Tela principal ──
  return (
    <div className="space-y-6 pb-12">
      {overrideModal}
      {endModal}

      <div className="hud-card p-6 rounded-2xl border border-white/5 space-y-4">
        <div className="flex flex-wrap items-center gap-3 justify-between">
          <div className="flex flex-wrap gap-2">
            {teams.map((t) => (
              <button key={t.id} type="button" onClick={() => setTeamId(t.id)} className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest border ${t.id === teamId ? 'bg-primary text-white border-primary' : 'bg-slate-900 text-slate-300 border-white/10'}`}>
                {t.name}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => { setEditingId(null); setDraft(newDraft(date)); setMessage(null); }} className={primaryBtn}>
            <Plus size={16} /> Novo treino
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Dia anterior" onClick={() => setDate(addDays(date, -1))} className={ghostBtn}><ChevronLeft size={16} /></button>
          <input type="date" aria-label="Dia" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="p-2 bg-slate-950 border border-white/10 rounded-xl font-black text-white text-sm" />
          <button type="button" aria-label="Próximo dia" onClick={() => setDate(addDays(date, 1))} className={ghostBtn}><ChevronRight size={16} /></button>
          <span className="text-sm font-black text-slate-300 ml-2">{WEEKDAY_LABELS[weekdayOf(date)]}{date === todayStr() ? ' · hoje' : ''}</span>
          {date !== todayStr() && <button type="button" onClick={() => setDate(todayStr())} className="text-xs font-bold text-primary hover:underline ml-2">Voltar para hoje</button>}
        </div>
      </div>

      {messageBox}

      <section className="space-y-3">
        <h3 className="text-sm font-black text-white uppercase italic tracking-widest">Treinos do dia ({plansOfDay.length})</h3>
        {plansOfDay.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhum treino neste dia. Use <strong>Novo treino</strong> para criar.</p>
        ) : (
          <ul className="space-y-3">{plansOfDay.map((p) => <PlanCard key={p.id} p={p} showAnswers />)}</ul>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-black text-white uppercase italic tracking-widest">Treinos que se repetem, em andamento ({repeatingPlans.length})</h3>
        {repeatingPlans.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhum. Treinos como a academia de terça e quinta aparecem aqui.</p>
        ) : (
          <ul className="space-y-3">{repeatingPlans.map((p) => <PlanCard key={p.id} p={p} showAnswers={false} />)}</ul>
        )}
      </section>
    </div>
  );
};

export default TrainingPlanner;
