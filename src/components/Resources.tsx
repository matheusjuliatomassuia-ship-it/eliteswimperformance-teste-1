import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Film, BrainCircuit, ExternalLink, Clock, Plus, X, Save, Trash2, Loader2 } from 'lucide-react';
import { ResourceType } from '../../types';
import { loadCoachTeams, CoachTeam } from '../data/teams';
import { loadTeamItems, createTeamItem, deleteTeamItem, TeamItem, safeUrl } from '../data/teamItems';

interface ResourceData {
  type: ResourceType;
  title: string;
  authorOrDirector: string;
  description: string;
  imageUrl: string;
  link: string;
  duration: string;
  steps: string[];
}

interface ResourcesProps {
  userRole: string;
  userId: string;
}

const inputClass =
  'w-full p-3 bg-slate-950 border border-white/10 rounded-xl font-bold text-white text-sm outline-none focus:ring-2 focus:ring-primary';
const labelClass = 'text-[12px] font-black text-slate-400 uppercase tracking-widest';

const TABS: { id: ResourceType; label: string; icon: any; author: string; empty: string }[] = [
  { id: 'Book', label: 'Livros', icon: BookOpen, author: 'Autor', empty: 'Nenhum livro indicado.' },
  { id: 'Movie', label: 'Filmes e documentários', icon: Film, author: 'Diretor ou canal', empty: 'Nenhum filme ou documentário indicado.' },
  { id: 'Mindfulness', label: 'Treino mental', icon: BrainCircuit, author: 'Autor ou fonte', empty: 'Nenhum exercício de treino mental.' },
];

const emptyForm = (type: ResourceType, teamId: string) => ({
  teamId, type, title: '', authorOrDirector: '', description: '', imageUrl: '', link: '', duration: '', steps: [] as string[],
});

const Resources: React.FC<ResourcesProps> = ({ userRole, userId }) => {
  const isCoach = userRole === 'Coach';
  const [tab, setTab] = useState<ResourceType>('Book');
  const [items, setItems] = useState<TeamItem<ResourceData>[]>([]);
  const [teams, setTeams] = useState<CoachTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [form, setForm] = useState<ReturnType<typeof emptyForm> | null>(null);
  const [newStep, setNewStep] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<TeamItem<ResourceData> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    const list = await loadTeamItems<ResourceData>('resource');
    setLoadFailed(list === null);
    setItems(list ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
    if (isCoach && userId) loadCoachTeams(userId).then(setTeams);
  }, [reload, isCoach, userId]);

  const current = TABS.find((t) => t.id === tab)!;
  const visible = items.filter((i) => i.data.type === tab);

  const addStep = () => {
    if (!form || !newStep.trim()) return;
    setForm({ ...form, steps: [...form.steps, newStep.trim().slice(0, 300)] });
    setNewStep('');
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!form.teamId) return setError('Escolha a equipe.');
    if (!form.title.trim()) return setError('Informe o título.');
    if (form.link.trim() && !safeUrl(form.link)) return setError('O link precisa começar com http:// ou https://');
    if (form.imageUrl.trim() && !safeUrl(form.imageUrl)) return setError('O endereço da capa precisa começar com http:// ou https://');
    const { teamId, ...rest } = form;
    setBusy(true);
    const problem = await createTeamItem<ResourceData>('resource', teamId, {
      ...rest,
      title: rest.title.trim().slice(0, 150),
      authorOrDirector: rest.authorOrDirector.trim().slice(0, 120),
      description: rest.description.trim().slice(0, 2000),
      link: rest.link.trim(),
      imageUrl: rest.imageUrl.trim(),
      duration: rest.duration.trim().slice(0, 40),
    });
    setBusy(false);
    if (problem) return setError(problem);
    setForm(null);
    setError('');
    await reload();
  };

  const confirmDelete = async () => {
    const target = deleteTarget;
    if (!target) return;
    setBusy(true);
    const problem = await deleteTeamItem(target.id);
    setBusy(false);
    setDeleteTarget(null);
    if (problem) return setError(problem);
    await reload();
  };

  return (
    <div className="space-y-6 animate-in fade-in pb-16">
      <div className="bg-surface rounded-2xl shadow-xl border border-white/5 overflow-hidden">
        <div className="p-6 border-b border-white/5 flex flex-col md:flex-row justify-between items-center gap-4 bg-slate-900/50">
          <div>
            <h2 className="text-2xl font-black text-white italic uppercase tracking-tight">Biblioteca</h2>
            <p className="text-slate-400 text-[12px] mt-1">{isCoach ? 'Indicações para os atletas da equipe.' : 'Indicações do técnico: livros, filmes e treino mental.'}</p>
          </div>
          {isCoach && !form && (
            <button onClick={() => { setForm(emptyForm(tab, teams[0]?.id || '')); setError(''); }} disabled={teams.length === 0}
              className="flex items-center gap-2 px-4 py-3 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-widest hover:bg-sky-600 disabled:opacity-50">
              <Plus size={16} /> Adicionar
            </button>
          )}
        </div>
        <div className="flex bg-slate-900" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => { setTab(t.id); if (form) setForm({ ...form, type: t.id }); }}
              className={`flex-1 flex flex-col items-center py-4 border-b-2 transition-all ${tab === t.id ? 'border-primary text-primary bg-primary/5' : 'border-transparent text-slate-400 hover:text-white'}`}>
              <t.icon size={20} className="mb-1" />
              <span className="text-[12px] font-black uppercase tracking-widest">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {isCoach && teams.length === 0 && !loading && <p className="text-sm text-amber-300">Crie uma equipe na aba Equipe para adicionar indicações.</p>}
      {error && !form && <p role="alert" className="text-sm font-bold text-red-300">{error}</p>}

      {form && (
        <form onSubmit={save} className="bg-surface border border-white/10 rounded-2xl p-6 space-y-5 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-black text-white uppercase italic tracking-widest">Adicionar em {current.label}</h3>
            <button type="button" onClick={() => { setForm(null); setError(''); }} className="flex items-center gap-1 px-3 py-2 rounded-lg border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/5"><X size={14} /> Cancelar</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {teams.length > 1 && (
              <div className="space-y-2 md:col-span-2">
                <label htmlFor="rs-team" className={labelClass}>Equipe</label>
                <select id="rs-team" value={form.teamId} onChange={(e) => setForm({ ...form, teamId: e.target.value })} className={inputClass}>
                  {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            )}
            <div className="space-y-2">
              <label htmlFor="rs-title" className={labelClass}>Título</label>
              <input id="rs-title" maxLength={150} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} />
            </div>
            <div className="space-y-2">
              <label htmlFor="rs-author" className={labelClass}>{current.author}</label>
              <input id="rs-author" maxLength={120} value={form.authorOrDirector} onChange={(e) => setForm({ ...form, authorOrDirector: e.target.value })} className={inputClass} />
            </div>
            <div className="space-y-2">
              <label htmlFor="rs-link" className={labelClass}>Link (opcional)</label>
              <input id="rs-link" type="url" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="https://..." className={inputClass} />
            </div>
            <div className="space-y-2">
              <label htmlFor="rs-img" className={labelClass}>Endereço da imagem da capa (opcional)</label>
              <input id="rs-img" type="url" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://..." className={inputClass} />
            </div>
            {tab !== 'Book' && (
              <div className="space-y-2">
                <label htmlFor="rs-dur" className={labelClass}>Duração (opcional)</label>
                <input id="rs-dur" maxLength={40} value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="Ex.: 1h40 ou 10 min" className={inputClass} />
              </div>
            )}
            <div className="space-y-2 md:col-span-2">
              <label htmlFor="rs-desc" className={labelClass}>Por que vale a pena (opcional)</label>
              <textarea id="rs-desc" rows={3} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} />
            </div>
          </div>

          {tab === 'Mindfulness' && (
            <div className="bg-black/30 p-4 rounded-2xl border border-white/5 space-y-3">
              <label htmlFor="rs-step" className={labelClass}>Passo a passo do exercício</label>
              <div className="flex gap-2">
                <input id="rs-step" value={newStep} onChange={(e) => setNewStep(e.target.value)} onKeyDown={(e: any) => { if (e.key === 'Enter') { e.preventDefault(); addStep(); } }} placeholder="Ex.: Respire fundo por 4 segundos" className={inputClass} />
                <button type="button" onClick={addStep} className="flex items-center gap-1 px-3 py-2 rounded-lg border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/5"><Plus size={14} /> Incluir</button>
              </div>
              <ol className="space-y-2">
                {form.steps.map((s, i) => (
                  <li key={i} className="flex items-center justify-between bg-slate-900/60 px-3 py-2 rounded-lg border border-white/5 text-sm text-slate-200">
                    <span>{i + 1}. {s}</span>
                    <button type="button" onClick={() => setForm({ ...form, steps: form.steps.filter((_, j) => j !== i) })} aria-label={`Tirar passo ${i + 1}`} className="text-slate-500 hover:text-red-400"><Trash2 size={14} /></button>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {error && <p role="alert" className="text-sm font-bold text-red-300">{error}</p>}
          <button type="submit" disabled={busy} className="flex items-center gap-2 px-4 py-3 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-widest hover:bg-sky-600 disabled:opacity-50">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Salvar
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-slate-400 flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Carregando...</p>
      ) : loadFailed ? (
        <p role="alert" className="text-sm font-bold text-red-300">Não foi possível carregar a biblioteca. Confira a conexão e recarregue a página.</p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-slate-500 italic">{current.empty}</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visible.map((r) => {
            const img = safeUrl(r.data.imageUrl);
            const link = safeUrl(r.data.link);
            return (
              <article key={r.id} className="bg-surface rounded-2xl border border-white/5 overflow-hidden shadow-xl flex flex-col">
                {img && <img src={img} alt={`Capa de ${r.data.title}`} loading="lazy" referrerPolicy="no-referrer" className="w-full h-44 object-cover bg-slate-900" />}
                <div className="p-5 flex flex-col gap-2 flex-1">
                  <div className="flex justify-between items-start gap-2">
                    <h3 className="text-base font-black text-white uppercase italic leading-tight">{r.data.title}</h3>
                    {isCoach && (
                      <button onClick={() => setDeleteTarget(r)} aria-label={`Apagar ${r.data.title}`} className="text-slate-500 hover:text-red-400 shrink-0"><Trash2 size={16} /></button>
                    )}
                  </div>
                  {r.data.authorOrDirector && <p className="text-sm text-slate-400">{r.data.authorOrDirector}</p>}
                  {r.data.duration && <p className="text-[12px] text-slate-400 flex items-center gap-1"><Clock size={12} /> {r.data.duration}</p>}
                  {r.data.description && <p className="text-sm text-slate-300 whitespace-pre-line">{r.data.description}</p>}
                  {r.data.steps?.length > 0 && (
                    <ol className="text-sm text-slate-300 space-y-1 list-decimal list-inside">
                      {r.data.steps.map((s, i) => <li key={i}>{s}</li>)}
                    </ol>
                  )}
                  {link && (
                    <a href={link} target="_blank" rel="noopener noreferrer" className="mt-auto pt-3 text-sm font-bold text-primary flex items-center gap-1 hover:underline">
                      <ExternalLink size={14} /> Abrir link
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="rs-del-title" className="bg-surface border border-white/10 rounded-3xl p-6 md:p-8 w-full max-w-md shadow-2xl space-y-4">
            <h3 id="rs-del-title" className="text-lg font-black text-white uppercase italic tracking-widest">Apagar indicação</h3>
            <p className="text-sm text-slate-300">Apagar <strong className="text-white">{deleteTarget.data.title}</strong> da biblioteca? Não dá para desfazer.</p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setDeleteTarget(null)} className="flex-1 py-3 rounded-2xl border border-white/10 text-slate-200 font-black text-xs uppercase tracking-widest hover:bg-white/5">Cancelar</button>
              <button type="button" disabled={busy} onClick={confirmDelete} className="flex-1 py-3 rounded-2xl bg-red-600 text-white font-black text-xs uppercase tracking-widest hover:bg-red-500 disabled:opacity-50">{busy ? 'Apagando...' : 'Apagar'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Resources;
