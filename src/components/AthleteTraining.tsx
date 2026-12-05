import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Waves, Dumbbell, Activity, ShieldPlus, Clock, ChevronLeft, ChevronRight, Loader2, CheckCircle2,
  XCircle, ChevronDown, ChevronUp, PlayCircle, Send, Lock,
} from 'lucide-react';
import { PoolSet, PoolEquipment } from '../../types';
import {
  TrainingPlan, SessionFeedback, AthleteContext, PlanKind, SkipReason, SKIP_REASONS, WEEKDAY_LABELS, GymLoad, MAX_KG,
  loadPlans, loadFeedback, loadAthleteContext, submitFeedback, lastLoadsBefore, exerciseKey, exerciseResults, formatKg,
  sessionsOn, canAnswer, todayStr, addDays, weekdayOf, formatDateBr, sessionLoad,
} from '../data/trainingPlans';

const KIND_ICON: Record<PlanKind, React.ElementType> = {
  'Natação': Waves,
  'Musculação': Dumbbell,
  'Preparação Física': Activity,
  'Preventivo': ShieldPlus,
};

const POOL_SECTIONS: { key: 'warmUp' | 'preSet' | 'mainSet' | 'coolDown'; label: string }[] = [
  { key: 'warmUp', label: 'Aquecimento' },
  { key: 'preSet', label: 'Pré-série' },
  { key: 'mainSet', label: 'Principal' },
  { key: 'coolDown', label: 'Soltura' },
];

const setMaterials = (s: PoolSet): PoolEquipment[] =>
  s.equipmentList ?? [s.equipment, s.equipment2, s.equipment3].filter((m): m is PoolEquipment => !!m && m !== 'Sem material');

// Só abre links http(s) (evita links maliciosos colados no campo de vídeo)
const safeUrl = (url?: string | null) => (url && /^https?:\/\//i.test(url) ? url : null);

const labelClass = 'text-[12px] font-black text-slate-400 uppercase tracking-widest';
const ghostBtn =
  'flex items-center gap-1 px-3 py-2 rounded-lg border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/5 disabled:opacity-50';

// ── Conteúdo do treino (séries, exercícios, descrição) ────────────────

const SessionContent: React.FC<{ plan: TrainingPlan }> = ({ plan }) => {
  const { pool, exercises, description } = plan.content;
  const video = safeUrl(plan.videoUrl);
  const hasRest = !!exercises?.some((ex) => ex.rest?.trim());
  const hasNotes = !!exercises?.some((ex) => ex.notes?.trim());
  return (
    <div className="space-y-4 text-sm">
      {pool &&
        POOL_SECTIONS.filter(({ key }) => pool[key]?.length).map(({ key, label }) => (
          <div key={key}>
            <p className="text-xs font-black text-primary uppercase italic mb-1">{label}</p>
            <ul className="space-y-1">
              {pool[key].map((s) => (
                <li key={s.id} className="flex flex-wrap gap-x-3 text-slate-200">
                  <span className="font-bold text-white">{s.description || 'Série'}</span>
                  {s.distance ? <span>{s.distance} m</span> : null}
                  {s.intensity && s.intensity !== 'N/A' ? <span className="text-sky-300">{s.intensity}</span> : null}
                  {s.interval ? <span>intervalo {s.interval}</span> : null}
                  {setMaterials(s).length > 0 && <span className="text-slate-400">{setMaterials(s).join(' + ')}</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      {plan.plannedVolumeM ? (
        <p className="font-black text-white">Metragem total: {plan.plannedVolumeM.toLocaleString('pt-BR')} m</p>
      ) : null}

      {exercises && exercises.length > 0 && (
        // Colunas vazias (sem descanso ou observação em nenhum exercício) não aparecem: sobra espaço no celular
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-[12px] uppercase text-slate-500">
                <th className="py-1 pr-3">Exercício</th>
                <th className="py-1 pr-3">Séries</th>
                <th className="py-1 pr-3">Reps</th>
                {hasRest && <th className="py-1 pr-3">Descanso</th>}
                {hasNotes && <th className="py-1">Observação</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {exercises.map((ex) => {
                const exVideo = safeUrl(ex.videoUrl);
                return (
                  <tr key={ex.id} className="text-slate-200">
                    <td className="py-2 pr-3 font-bold text-white">
                      {ex.name}
                      {exVideo && (
                        <a href={exVideo} target="_blank" rel="noopener noreferrer" className="ml-2 text-primary text-xs hover:underline">vídeo</a>
                      )}
                    </td>
                    <td className="py-2 pr-3">{ex.sets}</td>
                    <td className="py-2 pr-3">{ex.reps}</td>
                    {hasRest && <td className="py-2 pr-3">{ex.rest}</td>}
                    {hasNotes && <td className="py-2 text-slate-400">{ex.notes}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {description && <p className="whitespace-pre-wrap text-slate-200">{description}</p>}

      {video && (
        <a href={video} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-primary font-bold hover:underline">
          <PlayCircle size={16} /> Ver vídeo
        </a>
      )}

      {!pool && !exercises?.length && !description && !video && (
        <p className="text-slate-500">O técnico não colocou detalhes neste treino.</p>
      )}
    </div>
  );
};

// ── Escala de 0 a 10 ─────────────────────────────────────────────────

const Scale: React.FC<{ value: number | null; onChange: (v: number) => void; label: string; hint: string }> = ({ value, onChange, label, hint }) => (
  <div className="space-y-2">
    <p className={labelClass}>{label}</p>
    <div className="grid grid-cols-11 gap-1" role="group" aria-label={label}>
      {Array.from({ length: 11 }, (_, n) => (
        <button
          key={n}
          type="button"
          aria-pressed={value === n}
          onClick={() => onChange(n)}
          className={`py-2 rounded-lg text-sm font-black border transition-all ${
            value === n ? 'bg-primary border-primary text-white' : 'border-white/10 text-slate-300 hover:bg-white/5'
          }`}
        >
          {n}
        </button>
      ))}
    </div>
    <p className="text-[12px] text-slate-500">{hint}</p>
  </div>
);

// ── Resumo de uma resposta já enviada ─────────────────────────────────

const LoadsList: React.FC<{ plan: TrainingPlan; answer: SessionFeedback; history: SessionFeedback[] }> = ({ plan, answer, history }) => {
  const results = exerciseResults(plan, answer, history).filter((r) => r.kg != null);
  if (!answer.completed || results.length === 0) return null;
  return (
    <ul className="w-full flex flex-wrap gap-2 pt-1">
      {results.map((r) => (
        <li key={r.name} className="text-[12px] px-2 py-1 rounded-lg bg-white/5 text-slate-200">
          <strong className="text-white">{r.name}</strong> {formatKg(r.kg!)}
          {r.same ? <span className="text-slate-500"> · igual à última vez</span>
            : r.previousKg != null && r.previousKg !== r.kg ? <span className={r.kg! > r.previousKg ? 'text-emerald-300' : 'text-amber-300'}> · antes {formatKg(r.previousKg)}</span>
            : null}
        </li>
      ))}
    </ul>
  );
};

const AnswerSummary: React.FC<{ answer: SessionFeedback; plan: TrainingPlan; history: SessionFeedback[] }> = ({ answer, plan, history }) => (
  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm p-3 rounded-xl bg-slate-950/70 border border-white/5">
    <Lock size={14} className="text-slate-500" />
    {answer.completed ? (
      <span className="flex items-center gap-1 text-emerald-300 font-bold">
        <CheckCircle2 size={14} /> Fiz · PSE {answer.rpe} · PSR {answer.psr ?? '—'} · {answer.actualMinutes} min · carga {sessionLoad(answer)}
      </span>
    ) : (
      <span className="flex items-center gap-1 text-amber-300 font-bold">
        <XCircle size={14} /> Não fiz · {answer.skipReason}{answer.skipNote ? ` (${answer.skipNote})` : ''}
      </span>
    )}
    {answer.notes && <span className="text-slate-400 italic">"{answer.notes}"</span>}
    <span className="text-[12px] text-slate-500 ml-auto">
      enviado {new Date(answer.submittedAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
    </span>
    <LoadsList plan={plan} answer={answer} history={history} />
  </div>
);

// ── Formulário de resposta (com confirmação) ──────────────────────────

const FeedbackForm: React.FC<{
  plan: TrainingPlan;
  date: string;
  athleteId: string;
  history: SessionFeedback[];
  onSent: (message: string) => void;
}> = ({ plan, date, athleteId, history, onSent }) => {
  const [completed, setCompleted] = useState<boolean | null>(null);
  // Academia: já começa com o peso da última vez de cada exercício
  const exercises = (plan.content.exercises ?? []).filter((ex) => ex.name.trim());
  const lastLoads = useMemo(() => lastLoadsBefore(history, athleteId, date, '*'), [history, athleteId, date]);
  const lastKgText = (name: string) => lastLoads.get(exerciseKey(name))?.kg.toString().replace('.', ',') ?? '';
  const [weights, setWeights] = useState<Record<string, string>>(() =>
    Object.fromEntries(exercises.map((ex) => [ex.id, lastKgText(ex.name)])));
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  // Se o histórico atualizar (ex.: acabou de responder outro treino), preenche o que o atleta ainda não mexeu
  useEffect(() => {
    setWeights((w) => Object.fromEntries(exercises.map((ex) => [ex.id, touched[ex.id] ? w[ex.id] ?? '' : lastKgText(ex.name)])));
  }, [lastLoads]);
  const [repsDone, setRepsDone] = useState<Record<string, string>>({});
  const [rpe, setRpe] = useState<number | null>(null);
  const [psr, setPsr] = useState<number | null>(null);
  const [minutes, setMinutes] = useState('');
  const [notes, setNotes] = useState('');
  const [skipReason, setSkipReason] = useState<SkipReason | null>(null);
  const [skipNote, setSkipNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');

  const minutesNumber = Number(minutes);
  const parseKg = (v: string) => Number(v.trim().replace(',', '.'));

  // Só entram os exercícios em que o peso ou as repetições mudaram
  const gymLoads: GymLoad[] = exercises.flatMap((ex) => {
    const raw = (weights[ex.id] ?? '').trim();
    if (!raw) return [];
    const kg = parseKg(raw);
    const reps = (repsDone[ex.id] ?? '').trim();
    const last = lastLoads.get(exerciseKey(ex.name));
    const changed = !last || last.kg !== kg || (!!reps && reps !== ex.reps);
    return changed ? [{ name: ex.name.trim(), kg, ...(reps && reps !== ex.reps ? { reps } : {}) }] : [];
  });
  const filledCount = exercises.filter((ex) => (weights[ex.id] ?? '').trim()).length;

  const validate = () => {
    if (completed === null) return 'Diga se você fez ou não fez este treino.';
    if (completed) {
      if (rpe === null) return 'Marque o seu esforço (PSE).';
      if (psr === null) return 'Marque como você terminou o treino (PSR).';
      if (!Number.isInteger(minutesNumber) || minutesNumber < 1 || minutesNumber > 600) {
        return 'Informe quantos minutos você treinou (entre 1 e 600).';
      }
      const badWeight = exercises.find((ex) => {
        const raw = (weights[ex.id] ?? '').trim();
        const kg = parseKg(raw);
        return raw && (!Number.isFinite(kg) || kg < 0 || kg > MAX_KG);
      });
      if (badWeight) return `Peso inválido em "${badWeight.name}" (use kg, de 0 a ${MAX_KG}).`;
    } else if (!skipReason) {
      return 'Escolha o motivo de não ter feito o treino.';
    }
    return '';
  };

  const openConfirm = () => {
    const problem = validate();
    setError(problem);
    if (!problem) setConfirming(true);
  };

  const send = async () => {
    setIsSending(true);
    const { error: sendError } = await submitFeedback(athleteId, {
      planId: plan.id,
      sessionDate: date,
      completed: !!completed,
      rpe,
      psr,
      actualMinutes: completed ? minutesNumber : null,
      notes,
      skipReason,
      skipNote,
      gymLoads,
    });
    setIsSending(false);
    setConfirming(false);
    if (sendError) setError(sendError);
    else onSent(`Resposta de "${plan.title}" enviada.`);
  };

  const summary: [string, string][] = completed
    ? [
        ['Treino', plan.title],
        ['Fiz o treino', 'Sim'],
        ['Esforço (PSE)', String(rpe)],
        ['Recuperação (PSR)', String(psr)],
        ['Duração', `${minutesNumber} min`],
        ['Carga', String((rpe ?? 0) * minutesNumber)],
        ...(exercises.length ? [['Pesos', filledCount ? `${filledCount} exercício(s) · ${gymLoads.length} com peso novo` : 'não informados'] as [string, string]] : []),
        ['Comentário', notes ? 'preenchido' : '—'],
      ]
    : [
        ['Treino', plan.title],
        ['Fiz o treino', 'Não'],
        ['Motivo', skipReason || '—'],
        ['Observação', skipNote || '—'],
      ];

  return (
    <div className="space-y-5 pt-4 border-t border-white/5">
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={completed === true} onClick={() => setCompleted(true)} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase border ${completed === true ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-white/10 text-slate-300'}`}>
          <CheckCircle2 size={14} /> Fiz o treino
        </button>
        <button type="button" aria-pressed={completed === false} onClick={() => setCompleted(false)} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase border ${completed === false ? 'bg-amber-600 border-amber-600 text-white' : 'border-white/10 text-slate-300'}`}>
          <XCircle size={14} /> Não fiz
        </button>
      </div>

      {completed === true && (
        <div className="space-y-5">
          <Scale label="Esforço do treino (PSE)" value={rpe} onChange={setRpe} hint="0 = repouso · 1–2 = muito leve · 3 = moderado · 5 = difícil · 7 = muito difícil · 10 = esforço máximo, não dava mais" />
          <Scale label="Recuperação ao terminar (PSR)" value={psr} onChange={setPsr} hint="0 = nada recuperado, exausto · 5 = mais ou menos · 10 = totalmente recuperado, pronto para outro treino" />
          <div className="space-y-2">
            <label htmlFor={`min-${plan.id}-${date}`} className={labelClass}>Quanto tempo você treinou? (minutos)</label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                id={`min-${plan.id}-${date}`}
                type="number"
                inputMode="numeric"
                min={1}
                max={600}
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                placeholder="min"
                className="w-28 p-3 bg-slate-950 border border-white/10 rounded-xl font-black text-white text-sm"
              />
              {plan.plannedMinutes ? (
                <>
                  <span className="text-sm text-slate-400">Previsto: <strong className="text-white">{plan.plannedMinutes} min</strong></span>
                  <button type="button" onClick={() => setMinutes(String(plan.plannedMinutes))} className={ghostBtn}>Usar o previsto</button>
                </>
              ) : (
                <span className="text-sm text-slate-500">O técnico não informou a duração prevista.</span>
              )}
            </div>
          </div>

          {exercises.length > 0 && (
            <div className="space-y-3">
              <p className={labelClass}>Pesos usados (opcional)</p>
              <p className="text-[12px] text-slate-400">
                Cada campo já vem com o peso da última vez. Se usou o mesmo, não mexa: ele não é salvo de novo.
                Repetições: só preencha se fez diferente do previsto.
              </p>
              <ul className="space-y-2">
                {exercises.map((ex) => {
                  const last = lastLoads.get(exerciseKey(ex.name));
                  return (
                    <li key={ex.id} className="flex flex-wrap items-center gap-2 p-2 rounded-xl bg-white/[0.03] border border-white/5">
                      <span className="flex-1 min-w-[140px] text-sm font-bold text-white">{ex.name}</span>
                      <label className="flex items-center gap-1 text-[12px] text-slate-400">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={weights[ex.id] ?? ''}
                          onChange={(e) => { setTouched((t) => ({ ...t, [ex.id]: true })); setWeights((w) => ({ ...w, [ex.id]: e.target.value.replace(/[^\d.,]/g, '') })); }}
                          placeholder="0"
                          aria-label={`Peso em kg - ${ex.name}`}
                          className="w-20 p-2 bg-slate-950 border border-white/10 rounded-lg font-black text-white text-sm text-right"
                        />
                        kg
                      </label>
                      <input
                        type="text"
                        value={repsDone[ex.id] ?? ''}
                        onChange={(e) => setRepsDone((r) => ({ ...r, [ex.id]: e.target.value }))}
                        placeholder={ex.reps ? `reps: ${ex.reps}` : 'reps'}
                        aria-label={`Repetições feitas - ${ex.name}`}
                        className="w-24 p-2 bg-slate-950 border border-white/10 rounded-lg font-bold text-white text-sm"
                      />
                      <span className="w-full md:w-auto text-[12px] text-slate-500">
                        {last ? `Última vez: ${formatKg(last.kg)} (${formatDateBr(last.date)})` : 'Primeira vez'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}

      {completed === false && (
        <div className="space-y-3">
          <p className={labelClass}>Motivo</p>
          <div className="flex flex-wrap gap-2">
            {SKIP_REASONS.map((r) => (
              <button key={r} type="button" aria-pressed={skipReason === r} onClick={() => setSkipReason(r)} className={`px-4 py-2 rounded-xl text-xs font-black border ${skipReason === r ? 'bg-primary border-primary text-white' : 'border-white/10 text-slate-300'}`}>
                {r}
              </button>
            ))}
          </div>
          <input value={skipNote} onChange={(e) => setSkipNote(e.target.value)} placeholder="Observação (opcional). Ex.: dor no ombro" aria-label="Observação sobre o motivo" className="w-full p-3 bg-slate-950 border border-white/10 rounded-xl font-bold text-white text-sm" />
        </div>
      )}

      {completed !== null && (
        <div className="space-y-2">
          <label htmlFor={`notes-${plan.id}-${date}`} className={labelClass}>Comentário para o técnico (opcional)</label>
          <textarea id={`notes-${plan.id}-${date}`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Como foi o treino? Sensações, técnica..." className="w-full p-3 bg-slate-950 border border-white/10 rounded-xl font-bold text-white text-sm" />
        </div>
      )}

      {error && <p role="alert" className="text-sm font-bold text-red-300">{error}</p>}

      <button type="button" onClick={openConfirm} disabled={completed === null} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-widest hover:bg-sky-600 disabled:opacity-40">
        <Send size={16} /> Enviar resposta
      </button>

      {confirming && (
        <div className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" aria-labelledby={`confirm-${plan.id}`} className="bg-surface border border-white/10 rounded-3xl p-6 md:p-8 w-full max-w-md shadow-2xl">
            <h3 id={`confirm-${plan.id}`} className="text-lg font-black text-white uppercase italic tracking-widest mb-2">Confirmar resposta</h3>
            <p className="text-sm text-slate-300 mb-5">
              Confira se está tudo certo. Depois de enviar, <strong className="text-white">não será possível alterar</strong> a resposta deste treino.
            </p>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm mb-6 bg-slate-950 rounded-2xl p-4 border border-white/5">
              {summary.map(([k, v]) => (
                <React.Fragment key={k}>
                  <dt className="text-slate-400">{k}</dt>
                  <dd className="text-white font-bold text-right">{v}</dd>
                </React.Fragment>
              ))}
            </dl>
            {completed && (
              <p className="text-[13px] text-slate-400 mb-6 leading-relaxed">
                <strong className="text-slate-200">O que é a carga?</strong> É o esforço (PSE) vezes os minutos: mostra o quanto o treino pesou. Quanto maior, mais pesado.
                Ex.: 60 min leves (PSE 3) = 180; 90 min puxados (PSE 7) = 630. Carga alta não é um problema sozinha: o técnico acompanha se ela sobe muito de uma semana para outra.
              </p>
            )}
            <div className="flex gap-3">
              <button type="button" onClick={() => setConfirming(false)} className="flex-1 py-3 rounded-2xl border border-white/10 text-slate-200 font-black text-xs uppercase tracking-widest hover:bg-white/5">
                Voltar e revisar
              </button>
              <button type="button" disabled={isSending} onClick={send} className="flex-1 py-3 rounded-2xl bg-primary text-white font-black text-xs uppercase tracking-widest hover:bg-sky-600 disabled:opacity-50">
                {isSending ? 'Enviando...' : 'Confirmar envio'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ── Cartão de uma sessão ──────────────────────────────────────────────

const SessionCard: React.FC<{
  plan: TrainingPlan;
  date: string;
  athleteId: string;
  answer?: SessionFeedback;
  history: SessionFeedback[];
  contentOpenByDefault: boolean;
  onSent: (message: string) => void;
}> = ({ plan, date, athleteId, answer, history, contentOpenByDefault, onSent }) => {
  const [showContent, setShowContent] = useState(contentOpenByDefault);
  const Icon = KIND_ICON[plan.kind];
  const today = todayStr();
  return (
    <li className="rounded-2xl bg-surface border border-white/5 p-5 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="p-2 rounded-lg bg-primary/15 text-primary"><Icon size={18} /></div>
        <div className="flex-1 min-w-[10rem]">
          <p className="font-black text-white">
            {plan.startTime && <span className="text-primary mr-2"><Clock size={13} className="inline -mt-0.5" /> {plan.startTime}</span>}
            {plan.title} <span className="text-slate-500 font-bold text-sm">· {plan.kind}</span>
          </p>
          <p className="text-xs text-slate-400">
            {plan.plannedMinutes ? `${plan.plannedMinutes} min previstos` : 'Duração não informada'}
            {plan.category ? ` · ${plan.category}` : ''}
          </p>
        </div>
        <button type="button" onClick={() => setShowContent((v) => !v)} aria-expanded={showContent} className={ghostBtn}>
          {showContent ? <ChevronUp size={14} /> : <ChevronDown size={14} />} {showContent ? 'Esconder treino' : 'Ver treino'}
        </button>
      </div>

      {showContent && <SessionContent plan={plan} />}

      {answer ? (
        <AnswerSummary answer={answer} plan={plan} history={history} />
      ) : canAnswer(date) ? (
        <FeedbackForm plan={plan} date={date} athleteId={athleteId} history={history} onSent={onSent} />
      ) : date > today ? (
        <p className="text-xs text-slate-500">Você poderá responder no dia do treino.</p>
      ) : (
        <p className="text-xs text-slate-500">Prazo de resposta encerrado (só no dia do treino ou no dia seguinte).</p>
      )}
    </li>
  );
};

// ── Componente principal ──────────────────────────────────────────────

interface AthleteTrainingProps {
  athleteId: string;
  mode: 'week' | 'diary'; // week = aba Treino; diary = "Meus treinos de hoje" no Diário
}

// Segunda-feira da semana de uma data
const mondayOf = (date: string) => addDays(date, -((weekdayOf(date) + 6) % 7));

const AthleteTraining: React.FC<AthleteTrainingProps> = ({ athleteId, mode }) => {
  const [plans, setPlans] = useState<TrainingPlan[]>([]);
  const [feedback, setFeedback] = useState<SessionFeedback[]>([]);
  const [ctx, setCtx] = useState<AthleteContext | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [message, setMessage] = useState('');

  const reload = useCallback(async () => {
    const [p, f, c] = await Promise.all([loadPlans(), loadFeedback(), loadAthleteContext(athleteId)]);
    setPlans(p);
    setFeedback(f.filter((x) => x.athleteId === athleteId));
    setCtx(c);
    setIsLoading(false);
  }, [athleteId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const answerOf = (planId: string, date: string) =>
    feedback.find((f) => f.planId === planId && f.sessionDate === date);

  const handleSent = (text: string) => {
    setMessage(text);
    reload();
  };

  const today = todayStr();
  const yesterday = addDays(today, -1);

  const weekDays = useMemo(() => {
    const monday = mondayOf(selectedDate);
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  }, [selectedDate]);

  if (isLoading) {
    return (
      <div className="p-8 rounded-2xl border border-white/5 flex items-center gap-3 text-slate-400 text-sm">
        <Loader2 size={18} className="animate-spin" /> Carregando treinos...
      </div>
    );
  }

  if (!ctx || ctx.teamIds.size === 0) {
    return (
      <div className="p-8 rounded-2xl border border-white/5 bg-surface text-slate-300 text-sm">
        Você ainda não está em uma equipe. Peça o código ao seu técnico e entre pelo <strong className="text-white">Perfil</strong>; os treinos aparecem aqui.
      </div>
    );
  }

  const messageBox = message && (
    <p role="status" className="text-sm font-bold px-4 py-3 rounded-xl border text-emerald-300 bg-emerald-500/10 border-emerald-500/30">
      {message}
    </p>
  );

  // ── Diário: treinos de hoje e os de ontem ainda sem resposta ──
  if (mode === 'diary') {
    const todaySessions = sessionsOn(plans, ctx, today);
    const pendingYesterday = sessionsOn(plans, ctx, yesterday).filter((p) => !answerOf(p.id, yesterday));
    return (
      <div className="space-y-6">
        {messageBox}
        <section className="space-y-3">
          <h3 className="text-sm font-black text-white uppercase italic tracking-widest">Meus treinos de hoje ({todaySessions.length})</h3>
          {todaySessions.length === 0 ? (
            <p className="text-sm text-slate-400">Nenhum treino para hoje.</p>
          ) : (
            <ul className="space-y-4">
              {todaySessions.map((p) => (
                <SessionCard key={`${p.id}-${today}`} plan={p} date={today} athleteId={athleteId} history={feedback} answer={answerOf(p.id, today)} contentOpenByDefault={false} onSent={handleSent} />
              ))}
            </ul>
          )}
        </section>
        {pendingYesterday.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-sm font-black text-amber-300 uppercase italic tracking-widest">De ontem, ainda sem resposta ({pendingYesterday.length})</h3>
            <p className="text-xs text-slate-400">Você pode responder os treinos de ontem até o fim de hoje.</p>
            <ul className="space-y-4">
              {pendingYesterday.map((p) => (
                <SessionCard key={`${p.id}-${yesterday}`} plan={p} date={yesterday} athleteId={athleteId} history={feedback} contentOpenByDefault={false} onSent={handleSent} />
              ))}
            </ul>
          </section>
        )}
      </div>
    );
  }

  // ── Aba Treino: semana ──
  const daySessions = sessionsOn(plans, ctx, selectedDate);
  return (
    <div className="space-y-6 pb-12">
      <div className="bg-surface border border-white/5 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-label="Semana anterior" onClick={() => setSelectedDate(addDays(weekDays[0], -7))} className={ghostBtn}><ChevronLeft size={16} /></button>
          <p className="text-xs font-black text-slate-300 uppercase tracking-widest">
            Semana de {formatDateBr(weekDays[0])} a {formatDateBr(weekDays[6])}
          </p>
          <button type="button" aria-label="Próxima semana" onClick={() => setSelectedDate(addDays(weekDays[0], 7))} className={ghostBtn}><ChevronRight size={16} /></button>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {weekDays.map((d) => {
            const count = sessionsOn(plans, ctx, d).length;
            const selected = d === selectedDate;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedDate(d)}
                className={`py-2 rounded-xl border text-center transition-all ${selected ? 'bg-primary border-primary text-white' : d === today ? 'border-primary/50 text-white' : 'border-white/10 text-slate-400 hover:text-white'}`}
              >
                <span className="block text-[12px] font-black uppercase">{WEEKDAY_LABELS[weekdayOf(d)]}</span>
                <span className="block text-sm font-black">{d.slice(8, 10)}</span>
                <span className="block text-[12px]">{count > 0 ? `${count} treino${count > 1 ? 's' : ''}` : '—'}</span>
              </button>
            );
          })}
        </div>
        {selectedDate !== today && (
          <button type="button" onClick={() => setSelectedDate(today)} className="text-xs font-bold text-primary hover:underline">Voltar para hoje</button>
        )}
      </div>

      {messageBox}

      <section className="space-y-3">
        <h3 className="text-sm font-black text-white uppercase italic tracking-widest">
          {WEEKDAY_LABELS[weekdayOf(selectedDate)]}, {formatDateBr(selectedDate)}{selectedDate === today ? ' · hoje' : ''}
        </h3>
        {daySessions.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhum treino neste dia.</p>
        ) : (
          <ul className="space-y-4">
            {daySessions.map((p) => (
              <SessionCard key={`${p.id}-${selectedDate}`} plan={p} date={selectedDate} athleteId={athleteId} history={feedback} answer={answerOf(p.id, selectedDate)} contentOpenByDefault onSent={handleSent} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default AthleteTraining;
