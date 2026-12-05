import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Target, Plus, Pencil, Trash2, X, Save, Loader2, ChevronDown, ChevronUp, Share2, Lock, MessageSquare, Send, Trophy,
} from 'lucide-react';
import { loadCoachTeams, CoachTeam } from '../data/teams';
import { formatDateBr } from '../data/trainingPlans';
import { maskSwimTime, isValidSwimTime, SWIM_TIME_HINT } from '../utils/swimTime';
import { IndexPanel } from './IndexFlags';
import { PoolKey } from '../utils/indexes';
import { fetchProfile } from '../auth';
import { TeamCompetition, POOL_EVENTS, OPEN_WATER_EVENTS, eventsFor } from '../data/competitions';
import {
  TacticalPlan, TacticalPlanInput, StrategyComment, StrategySplit,
  loadStrategies, createStrategy, updateStrategy, setStrategyShared, deleteStrategy,
  loadComments, addComment, deleteComment,
} from '../data/strategies';

interface StrategyProps {
  userRole: string;
  userId: string;
  competitions: TeamCompetition[];
}

const inputClass =
  'w-full p-3 bg-slate-950 border border-white/10 rounded-xl font-bold text-white text-sm outline-none focus:ring-2 focus:ring-primary';
const labelClass = 'text-[12px] font-black text-slate-400 uppercase tracking-widest';
const primaryBtn =
  'flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-widest hover:bg-sky-600 disabled:opacity-50 disabled:cursor-not-allowed';
const ghostBtn =
  'flex items-center gap-1 px-3 py-2 rounded-lg border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/5 disabled:opacity-50';

const emptyDraft = (athleteId: string): TacticalPlanInput => ({
  athleteId, competitionId: null, event: '', targetTime: '', splits: [], focusPoints: [], notes: '', shared: false,
});

const formatDateTime = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const StrategyComponent: React.FC<StrategyProps> = ({ userRole, userId, competitions }) => {
  const isCoach = userRole === 'Coach';
  const [plans, setPlans] = useState<TacticalPlan[]>([]);
  const [comments, setComments] = useState<StrategyComment[]>([]);
  const [teams, setTeams] = useState<CoachTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [athleteFilter, setAthleteFilter] = useState('');
  const [draft, setDraft] = useState<TacticalPlanInput | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [splitStep, setSplitStep] = useState(50);
  const [focusInput, setFocusInput] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<TacticalPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [myProfile, setMyProfile] = useState<{ gender?: 'M' | 'F'; birthDate?: string; category?: string } | null>(null);
  const [poolChoice, setPoolChoice] = useState<PoolKey>('50m'); // piscina para os índices quando não há competição
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const reload = useCallback(async () => {
    const [p, c] = await Promise.all([loadStrategies(), loadComments()]);
    setLoadFailed(p === null);
    setPlans(p ?? []);
    setComments(c);
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
    if (isCoach && userId) loadCoachTeams(userId).then(setTeams);
    // Atleta: dados do próprio perfil para calcular os índices da categoria
    if (!isCoach && userId) {
      fetchProfile(userId).then((p) => p && setMyProfile({ gender: p.gender === 'F' ? 'F' : 'M', birthDate: p.birth_date || '', category: p.category || '' }));
    }
  }, [reload, isCoach, userId]);

  // Gênero, nascimento e categoria do atleta (para os índices)
  const athleteInfo = (id: string) => {
    if (!isCoach) return myProfile;
    const a = teams.flatMap((t) => t.athletes).find((x) => x.id === id);
    return a ? { gender: a.gender, birthDate: a.birthDate, category: a.category } : null;
  };

  // Piscina da competição ligada; sem competição, a escolhida no formulário (padrão 50 m)
  const poolOf = (competitionId: string | null, fallback: PoolKey): PoolKey | null => {
    const comp = competitionId ? competitions.find((c) => c.id === competitionId) : undefined;
    if (!comp) return fallback;
    return comp.type === 'OpenWater' ? null : comp.poolSize;
  };

  // Atletas do técnico (sem repetir quem está em mais de uma equipe)
  const athletes = useMemo(() => {
    const byId = new Map<string, string>();
    teams.forEach((t) => t.athletes.forEach((a) => byId.set(a.id, a.name)));
    return [...byId.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [teams]);
  const athleteName = (id: string) => athletes.find((a) => a.id === id)?.name || 'Atleta';

  // Competições em que o atleta pode ser inscrito (equipes dele)
  const competitionsFor = (athleteId: string) => {
    if (!isCoach) return competitions;
    const teamIds = new Set(teams.filter((t) => t.athletes.some((a) => a.id === athleteId)).map((t) => t.id));
    return competitions.filter((c) => teamIds.has(c.teamId));
  };
  const competitionOf = (id: string | null) => (id ? competitions.find((c) => c.id === id) : undefined);

  const visiblePlans = isCoach && athleteFilter ? plans.filter((p) => p.athleteId === athleteFilter) : plans;

  // De quem é a estratégia, do ponto de vista de quem está vendo
  const originLabel = (p: TacticalPlan) => {
    if (p.createdBy !== p.athleteId) return { text: 'Do técnico', style: 'bg-primary/20 text-primary border-primary/30' };
    if (!isCoach) return p.shared
      ? { text: 'Minha simulação · compartilhada', style: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' }
      : { text: 'Minha simulação · só eu vejo', style: 'bg-white/5 text-slate-300 border-white/10' };
    return { text: 'Do atleta (compartilhada)', style: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' };
  };

  // ── Formulário ─────────────────────────────────────────────────────
  const openNew = () => {
    setEditingId(null);
    setDraft(emptyDraft(isCoach ? athleteFilter || athletes[0]?.id || '' : userId));
    setFocusInput('');
    setError('');
    setNotice('');
  };

  const openEdit = (p: TacticalPlan) => {
    setEditingId(p.id);
    setDraft({
      athleteId: p.athleteId, competitionId: p.competitionId, event: p.event, targetTime: p.targetTime || '',
      splits: p.splits, focusPoints: p.focusPoints, notes: p.notes, shared: p.shared,
    });
    setFocusInput('');
    setError('');
    setNotice('');
  };

  const eventOptions = (d: TacticalPlanInput) => {
    const comp = competitionOf(d.competitionId);
    const base = comp ? eventsFor(comp) : [...POOL_EVENTS, ...OPEN_WATER_EVENTS];
    return d.event && !base.includes(d.event) ? [d.event, ...base] : base; // mantém prova antiga ao editar
  };

  const addSplit = () => {
    if (!draft) return;
    const last = draft.splits[draft.splits.length - 1]?.distance || 0;
    setDraft({ ...draft, splits: [...draft.splits, { distance: last + splitStep, time: '', instruction: '' }] });
  };

  const updateSplit = (index: number, field: keyof StrategySplit, value: string) => {
    if (!draft) return;
    const splits = draft.splits.map((s, i) =>
      i !== index ? s : { ...s, [field]: field === 'distance' ? Number(value) || 0 : field === 'time' ? maskSwimTime(value) : value },
    );
    setDraft({ ...draft, splits });
  };

  const addFocus = () => {
    if (!draft || !focusInput.trim()) return;
    setDraft({ ...draft, focusPoints: [...draft.focusPoints, focusInput.trim().slice(0, 120)] });
    setFocusInput('');
  };

  const saveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.athleteId) return setError('Escolha o atleta.');
    if (!draft.event) return setError('Escolha a prova.');
    if (draft.targetTime && !isValidSwimTime(draft.targetTime)) return setError('Tempo-alvo inválido. Ex.: 00:56.45');
    const badSplit = draft.splits.findIndex((s) => s.distance <= 0 || (s.time !== '' && !isValidSwimTime(s.time)));
    if (badSplit >= 0) return setError(`Parcial ${badSplit + 1}: confira a distância e o tempo (ex.: 00:28.10).`);
    setBusy(true);
    const problem = editingId ? await updateStrategy(editingId, draft) : await createStrategy(draft);
    setBusy(false);
    if (problem) return setError(problem);
    setDraft(null);
    setEditingId(null);
    setError('');
    setNotice(editingId ? 'Estratégia atualizada.' : 'Estratégia criada.');
    await reload();
  };

  // ── Ações nos cartões ──────────────────────────────────────────────
  const toggleShared = async (p: TacticalPlan) => {
    setBusy(true);
    const problem = await setStrategyShared(p.id, !p.shared);
    setBusy(false);
    if (problem) return setError(problem);
    setNotice(p.shared ? 'Agora só você vê esta estratégia.' : 'Estratégia compartilhada com o técnico.');
    await reload();
  };

  const confirmDelete = async () => {
    const target = deleteTarget;
    if (!target) return;
    setBusy(true);
    const problem = await deleteStrategy(target.id);
    setBusy(false);
    setDeleteTarget(null);
    if (problem) return setError(problem);
    setNotice('Estratégia apagada.');
    await reload();
  };

  const sendComment = async (strategyId: string) => {
    if (!commentText.trim()) return;
    setBusy(true);
    const problem = await addComment(strategyId, commentText.slice(0, 1000));
    setBusy(false);
    if (problem) return setError(problem);
    setCommentText('');
    setComments(await loadComments());
  };

  const removeComment = async (id: string) => {
    const problem = await deleteComment(id);
    if (problem) return setError(problem);
    setComments(await loadComments());
  };

  // ── Telas ──────────────────────────────────────────────────────────
  const renderForm = () => {
    if (!draft) return null;
    const comps = competitionsFor(draft.athleteId);
    return (
      <form onSubmit={saveDraft} className="bg-surface border border-white/10 rounded-2xl p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-black text-white uppercase italic tracking-widest">{editingId ? 'Editar estratégia' : isCoach ? 'Nova estratégia' : 'Nova simulação'}</h3>
          <button type="button" onClick={() => { setDraft(null); setEditingId(null); setError(''); }} className={ghostBtn}><X size={14} /> Cancelar</button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {isCoach && (
            <div className="space-y-2">
              <label htmlFor="st-athlete" className={labelClass}>Atleta</label>
              <select id="st-athlete" disabled={!!editingId} value={draft.athleteId} onChange={(e) => setDraft({ ...draft, athleteId: e.target.value, competitionId: null })} className={inputClass}>
                <option value="">Escolha...</option>
                {athletes.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          )}
          <div className="space-y-2">
            <label htmlFor="st-comp" className={labelClass}>Competição (opcional)</label>
            <select id="st-comp" value={draft.competitionId || ''} onChange={(e) => setDraft({ ...draft, competitionId: e.target.value || null })} className={inputClass}>
              <option value="">Sem competição</option>
              {comps.map((c) => <option key={c.id} value={c.id}>{c.name} · {formatDateBr(c.startDate)}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="st-event" className={labelClass}>Prova</label>
            <select id="st-event" value={draft.event} onChange={(e) => setDraft({ ...draft, event: e.target.value })} className={inputClass}>
              <option value="">Escolha...</option>
              {eventOptions(draft).map((ev) => <option key={ev} value={ev}>{ev}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="st-target" className={labelClass}>Tempo-alvo</label>
            <input id="st-target" inputMode="numeric" value={draft.targetTime || ''} onChange={(e) => setDraft({ ...draft, targetTime: maskSwimTime(e.target.value) })} placeholder="00:56.45" className={`${inputClass} font-mono`} />
            <p className="text-[12px] text-slate-500">{SWIM_TIME_HINT}</p>
          </div>
        </div>

        {/* Sinalizador de índice: quais índices o tempo-alvo alcança */}
        {draft.event && draft.targetTime && isValidSwimTime(draft.targetTime) && (
          <div className="bg-black/30 p-4 rounded-2xl border border-white/5 space-y-2">
            {!draft.competitionId && (
              <div className="flex items-center gap-2" role="group" aria-label="Piscina para conferir os índices">
                <span className="text-[12px] text-slate-400">Piscina:</span>
                {(['50m', '25m'] as const).map((p) => (
                  <button key={p} type="button" aria-pressed={poolChoice === p} onClick={() => setPoolChoice(p)} className={`px-2 py-1 text-[12px] font-black rounded ${poolChoice === p ? 'bg-primary text-white' : 'text-slate-400 border border-white/10'}`}>{p}</button>
                ))}
              </div>
            )}
            <IndexPanel time={draft.targetTime} event={draft.event} pool={poolOf(draft.competitionId, poolChoice)} athlete={athleteInfo(draft.athleteId)} />
          </div>
        )}

        <div className="bg-black/30 p-4 rounded-2xl border border-white/5 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <p className={labelClass}>Parciais (passagem acumulada)</p>
            <div className="flex bg-slate-900 p-1 rounded-lg border border-white/5" role="group" aria-label="Distância entre parciais">
              {[25, 50, 100].map((n) => (
                <button key={n} type="button" aria-pressed={splitStep === n} onClick={() => setSplitStep(n)} className={`px-3 py-1 text-[12px] font-black rounded ${splitStep === n ? 'bg-primary text-white' : 'text-slate-400'}`}>{n} m</button>
              ))}
            </div>
          </div>
          {draft.splits.map((s, i) => (
            <div key={i} className="grid grid-cols-[80px_120px_1fr_auto] gap-2 items-center">
              <input aria-label={`Distância da parcial ${i + 1}`} type="number" min={1} value={s.distance} onChange={(e) => updateSplit(i, 'distance', e.target.value)} className={`${inputClass} text-center`} />
              <input aria-label={`Passagem da parcial ${i + 1}`} inputMode="numeric" value={s.time} onChange={(e) => updateSplit(i, 'time', e.target.value)} placeholder="00:28.10" className={`${inputClass} font-mono`} />
              <input aria-label={`Instrução da parcial ${i + 1}`} value={s.instruction} onChange={(e) => updateSplit(i, 'instruction', e.target.value)} placeholder="Ex.: saída forte, 6 braçadas por respiração" className={inputClass} />
              <button type="button" onClick={() => setDraft({ ...draft, splits: draft.splits.filter((_, j) => j !== i) })} aria-label={`Tirar parcial ${i + 1}`} className="text-slate-500 hover:text-red-400"><Trash2 size={16} /></button>
            </div>
          ))}
          <button type="button" onClick={addSplit} className={ghostBtn}><Plus size={14} /> Adicionar parcial de {splitStep} m</button>
        </div>

        <div className="space-y-2">
          <label htmlFor="st-focus" className={labelClass}>Pontos de foco</label>
          <div className="flex gap-2">
            <input id="st-focus" value={focusInput} onChange={(e) => setFocusInput(e.target.value)} onKeyDown={(e: any) => { if (e.key === 'Enter') { e.preventDefault(); addFocus(); } }} placeholder="Ex.: virada rápida, pernada forte no fim" className={inputClass} />
            <button type="button" onClick={addFocus} className={ghostBtn}><Plus size={14} /> Incluir</button>
          </div>
          {draft.focusPoints.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {draft.focusPoints.map((f, i) => (
                <span key={i} className="flex items-center gap-1 px-3 py-1 rounded-lg bg-primary/10 border border-primary/30 text-primary text-xs font-bold">
                  {f}
                  <button type="button" onClick={() => setDraft({ ...draft, focusPoints: draft.focusPoints.filter((_, j) => j !== i) })} aria-label={`Tirar ${f}`}><X size={12} /></button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="st-notes" className={labelClass}>Observações</label>
          <textarea id="st-notes" rows={3} maxLength={2000} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="Orientações sobre ritmo, viradas, respiração, cabeça para a prova..." className={inputClass} />
        </div>

        {!isCoach && (
          <label className="flex items-start gap-3 text-sm text-slate-300 cursor-pointer">
            <input type="checkbox" checked={draft.shared} onChange={(e) => setDraft({ ...draft, shared: e.target.checked })} className="mt-1 w-4 h-4" />
            <span><strong className="text-white">Compartilhar com o técnico.</strong> Desmarcado, só você vê. Dá para mudar depois.</span>
          </label>
        )}

        {error && <p role="alert" className="text-sm font-bold text-red-300">{error}</p>}
        <button type="submit" disabled={busy} className={primaryBtn}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} {editingId ? 'Salvar alterações' : 'Salvar estratégia'}
        </button>
      </form>
    );
  };

  const renderDetails = (p: TacticalPlan) => {
    const isAuthor = p.createdBy === userId;
    const canTalk = p.createdBy !== p.athleteId || p.shared; // os dois veem
    const planComments = comments.filter((c) => c.strategyId === p.id);
    return (
      <div className="border-t border-white/5 pt-4 space-y-4">
        {p.targetTime && isValidSwimTime(p.targetTime) && (
          <IndexPanel time={p.targetTime} event={p.event} pool={poolOf(p.competitionId, '50m')} athlete={athleteInfo(p.athleteId)} />
        )}
        {p.splits.length > 0 && (
          <div className="space-y-1">
            <p className={labelClass}>Parciais</p>
            <ul className="space-y-1">
              {p.splits.map((s, i) => (
                <li key={i} className="grid grid-cols-[70px_90px_1fr] gap-3 text-sm bg-slate-950/60 border border-white/5 rounded-lg px-3 py-2">
                  <span className="font-black text-slate-300">{s.distance} m</span>
                  <span className="font-mono font-black text-white">{s.time || '—'}</span>
                  <span className="text-slate-300">{s.instruction}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {p.focusPoints.length > 0 && (
          <div className="space-y-1">
            <p className={labelClass}>Pontos de foco</p>
            <div className="flex flex-wrap gap-2">
              {p.focusPoints.map((f, i) => <span key={i} className="px-3 py-1 rounded-lg bg-primary/10 border border-primary/30 text-primary text-xs font-bold">{f}</span>)}
            </div>
          </div>
        )}
        {p.notes && (
          <div className="space-y-1">
            <p className={labelClass}>Observações</p>
            <p className="text-sm text-slate-300 whitespace-pre-line">{p.notes}</p>
          </div>
        )}

        <div className="space-y-2">
          <p className={`${labelClass} flex items-center gap-1`}><MessageSquare size={12} /> Conversa</p>
          {!canTalk ? (
            <p className="text-sm text-slate-500">Compartilhe com o técnico para conversarem sobre esta estratégia.</p>
          ) : (
            <>
              {planComments.length === 0 && <p className="text-sm text-slate-500 italic">Nenhum comentário ainda.</p>}
              <ul className="space-y-2">
                {planComments.map((c) => (
                  <li key={c.id} className={`rounded-xl px-3 py-2 text-sm border ${c.authorId === userId ? 'bg-primary/10 border-primary/20' : 'bg-white/5 border-white/5'}`}>
                    <div className="flex items-center justify-between gap-2 text-[12px] text-slate-400 mb-1">
                      <span className="font-black text-slate-200">{c.authorId === userId ? 'Você' : c.authorName}</span>
                      <span className="flex items-center gap-2">
                        {formatDateTime(c.createdAt)}
                        {c.authorId === userId && (
                          <button type="button" onClick={() => removeComment(c.id)} aria-label="Apagar meu comentário" className="text-slate-500 hover:text-red-400"><Trash2 size={12} /></button>
                        )}
                      </span>
                    </div>
                    <p className="text-slate-200 whitespace-pre-line">{c.body}</p>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <textarea aria-label="Escrever comentário" rows={2} maxLength={1000} value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder={isCoach ? 'Escreva para o atleta...' : 'Escreva para o técnico...'} className={inputClass} />
                <button type="button" disabled={busy || !commentText.trim()} onClick={() => sendComment(p.id)} className={primaryBtn} aria-label="Enviar comentário"><Send size={14} /></button>
              </div>
            </>
          )}
        </div>

        {isAuthor && (
          <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5">
            <button type="button" onClick={() => openEdit(p)} className={ghostBtn}><Pencil size={14} /> Editar</button>
            {!isCoach && (
              <button type="button" disabled={busy} onClick={() => toggleShared(p)} className={ghostBtn}>
                {p.shared ? <><Lock size={14} /> Parar de compartilhar</> : <><Share2 size={14} /> Compartilhar com o técnico</>}
              </button>
            )}
            <button type="button" onClick={() => setDeleteTarget(p)} className={`${ghostBtn} text-red-300`}><Trash2 size={14} /> Apagar</button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in pb-20">
      <div className="bg-surface border border-white/5 p-6 rounded-xl flex flex-col md:flex-row justify-between items-center gap-4 shadow-xl">
        <div className="flex items-center">
          <div className="p-3 bg-primary/10 rounded-xl mr-4 border border-primary/20"><Target className="text-primary" size={24} /></div>
          <div>
            <h2 className="text-2xl font-black text-white italic uppercase tracking-tight">Tática de prova</h2>
            <p className="text-slate-400 text-[12px]">
              {isCoach
                ? 'Monte a estratégia de cada atleta. Simulações que o atleta compartilhar também aparecem aqui.'
                : 'Veja as estratégias do técnico e monte as suas simulações. Só você vê até compartilhar.'}
            </p>
          </div>
        </div>
        {!draft && (
          <button onClick={openNew} disabled={isCoach && athletes.length === 0} className={primaryBtn}><Plus size={16} /> {isCoach ? 'Nova estratégia' : 'Nova simulação'}</button>
        )}
      </div>

      {notice && <p role="status" className="text-sm font-bold text-emerald-300">{notice}</p>}
      {error && !draft && <p role="alert" className="text-sm font-bold text-red-300">{error}</p>}

      {draft ? renderForm() : (
        <>
          {isCoach && athletes.length > 0 && (
            <div className="flex items-center gap-3">
              <label htmlFor="st-filter" className={labelClass}>Atleta</label>
              <select id="st-filter" value={athleteFilter} onChange={(e) => setAthleteFilter(e.target.value)} className={`${inputClass} max-w-xs`}>
                <option value="">Todos</option>
                {athletes.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          )}

          {loading ? (
            <p className="text-sm text-slate-400 flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Carregando...</p>
          ) : loadFailed ? (
            <p role="alert" className="text-sm font-bold text-red-300">Não foi possível carregar as estratégias. Confira a conexão e recarregue a página.</p>
          ) : visiblePlans.length === 0 ? (
            <p className="text-sm text-slate-500 italic">Nenhuma estratégia ainda.</p>
          ) : (
            <div className="space-y-4">
              {visiblePlans.map((p) => {
                const comp = competitionOf(p.competitionId);
                const origin = originLabel(p);
                const open = expandedId === p.id;
                const count = comments.filter((c) => c.strategyId === p.id).length;
                return (
                  <div key={p.id} className="bg-surface border border-white/5 rounded-2xl p-5 shadow-xl space-y-3">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2 py-0.5 rounded-md text-[12px] font-black border ${origin.style}`}>{origin.text}</span>
                          {isCoach && <span className="text-sm font-black text-slate-200">{athleteName(p.athleteId)}</span>}
                        </div>
                        <h3 className="text-base font-black text-white uppercase italic">
                          {p.event}{p.targetTime && <span className="font-mono text-primary"> · alvo {p.targetTime}</span>}
                        </h3>
                        {comp && <p className="text-sm text-slate-400 flex items-center gap-1"><Trophy size={14} /> {comp.name} · {formatDateBr(comp.startDate)}</p>}
                      </div>
                      <button type="button" onClick={() => { setExpandedId(open ? null : p.id); setCommentText(''); }} aria-expanded={open} className={ghostBtn}>
                        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />} {open ? 'Fechar' : `Ver${count > 0 ? ` · ${count} comentário(s)` : ''}`}
                      </button>
                    </div>
                    {open && renderDetails(p)}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="st-del-title" className="bg-surface border border-white/10 rounded-3xl p-6 md:p-8 w-full max-w-md shadow-2xl space-y-4">
            <h3 id="st-del-title" className="text-lg font-black text-white uppercase italic tracking-widest">Apagar estratégia</h3>
            <p className="text-sm text-slate-300">
              Apagar a estratégia de <strong className="text-white">{deleteTarget.event}</strong>? Os comentários dela também serão apagados. Não dá para desfazer.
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

export default StrategyComponent;
