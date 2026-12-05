import React, { useCallback, useEffect, useState } from 'react';
import { Megaphone, Plus, Trash2, AlertTriangle, Save, X, Loader2 } from 'lucide-react';
import { loadCoachTeams, CoachTeam } from '../data/teams';
import { loadTeamItems, createTeamItem, deleteTeamItem, TeamItem } from '../data/teamItems';

type Priority = 'Normal' | 'Importante' | 'Urgente';

interface AnnouncementData {
  title: string;
  content: string;
  priority: Priority;
  author: string;
}

interface AnnouncementsProps {
  userRole: string;
  userId: string;
  userName: string;
}

const inputClass =
  'w-full p-3 bg-slate-950 border border-white/10 rounded-xl font-bold text-white text-sm outline-none focus:ring-2 focus:ring-primary';
const labelClass = 'text-[12px] font-black text-slate-400 uppercase tracking-widest';

const PRIORITY_STYLE: Record<Priority, string> = {
  Urgente: 'border-red-500/40 text-red-300 bg-red-500/10',
  Importante: 'border-primary/40 text-primary bg-primary/10',
  Normal: 'border-slate-600 text-slate-300 bg-slate-800/50',
};

const formatDateTime = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const Announcements: React.FC<AnnouncementsProps> = ({ userRole, userId, userName }) => {
  const isCoach = userRole === 'Coach';
  const [items, setItems] = useState<TeamItem<AnnouncementData>[]>([]);
  const [teams, setTeams] = useState<CoachTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [form, setForm] = useState<{ teamId: string; title: string; content: string; priority: Priority } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TeamItem<AnnouncementData> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    const list = await loadTeamItems<AnnouncementData>('announcement');
    setLoadFailed(list === null);
    setItems(list ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
    if (isCoach && userId) loadCoachTeams(userId).then(setTeams);
  }, [reload, isCoach, userId]);

  const teamName = (id: string) => (teams.length > 1 ? teams.find((t) => t.id === id)?.name : undefined);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!form.teamId) return setError('Escolha a equipe.');
    if (!form.title.trim() || !form.content.trim()) return setError('Preencha o título e a mensagem.');
    setBusy(true);
    const problem = await createTeamItem<AnnouncementData>('announcement', form.teamId, {
      title: form.title.trim().slice(0, 120),
      content: form.content.trim().slice(0, 2000),
      priority: form.priority,
      author: userName,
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
    <div className="space-y-6 animate-in fade-in pb-20">
      <div className="bg-surface p-6 rounded-2xl border border-white/5 shadow-2xl flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20">
            <Megaphone className="text-primary" size={28} />
          </div>
          <div>
            <h2 className="text-2xl font-black text-white italic uppercase tracking-tighter">Mural de avisos</h2>
            <p className="text-slate-400 text-[12px]">{isCoach ? 'Avisos para os atletas da equipe.' : 'Avisos do técnico para a equipe.'}</p>
          </div>
        </div>
        {isCoach && !form && (
          <button
            onClick={() => { setForm({ teamId: teams[0]?.id || '', title: '', content: '', priority: 'Normal' }); setError(''); }}
            disabled={teams.length === 0}
            className="flex items-center gap-2 px-4 py-3 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-widest hover:bg-sky-600 disabled:opacity-50"
          >
            <Plus size={16} /> Novo aviso
          </button>
        )}
      </div>

      {isCoach && teams.length === 0 && !loading && <p className="text-sm text-amber-300">Crie uma equipe na aba Equipe para publicar avisos.</p>}
      {error && !form && <p role="alert" className="text-sm font-bold text-red-300">{error}</p>}

      {form && (
        <form onSubmit={save} className="bg-surface border border-white/10 rounded-2xl p-6 space-y-5 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-black text-white uppercase italic tracking-widest">Novo aviso</h3>
            <button type="button" onClick={() => { setForm(null); setError(''); }} className="flex items-center gap-1 px-3 py-2 rounded-lg border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/5"><X size={14} /> Cancelar</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {teams.length > 1 && (
              <div className="space-y-2">
                <label htmlFor="an-team" className={labelClass}>Equipe</label>
                <select id="an-team" value={form.teamId} onChange={(e) => setForm({ ...form, teamId: e.target.value })} className={inputClass}>
                  {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            )}
            <div className="space-y-2">
              <label htmlFor="an-title" className={labelClass}>Título</label>
              <input id="an-title" maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex.: Treino de sábado antecipado" className={inputClass} />
            </div>
            <div className="space-y-2">
              <p className={labelClass}>Prioridade</p>
              <div className="flex gap-2">
                {(['Normal', 'Importante', 'Urgente'] as const).map((p) => (
                  <button key={p} type="button" aria-pressed={form.priority === p} onClick={() => setForm({ ...form, priority: p })}
                    className={`px-3 py-2 rounded-xl text-xs font-black border ${form.priority === p ? PRIORITY_STYLE[p] : 'border-white/10 text-slate-400'}`}>
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <label htmlFor="an-content" className={labelClass}>Mensagem</label>
            <textarea id="an-content" rows={4} maxLength={2000} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="Escreva o aviso..." className={inputClass} />
          </div>
          {error && <p role="alert" className="text-sm font-bold text-red-300">{error}</p>}
          <button type="submit" disabled={busy} className="flex items-center gap-2 px-4 py-3 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-widest hover:bg-sky-600 disabled:opacity-50">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Publicar
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-slate-400 flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Carregando...</p>
      ) : loadFailed ? (
        <p role="alert" className="text-sm font-bold text-red-300">Não foi possível carregar os avisos. Confira a conexão e recarregue a página.</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-slate-500 italic">Nenhum aviso no mural.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((a) => (
            <article key={a.id} className={`bg-surface rounded-2xl border p-6 flex flex-col shadow-xl ${a.data.priority === 'Urgente' ? 'border-red-500/40' : a.data.priority === 'Importante' ? 'border-primary/40' : 'border-white/5'}`}>
              <div className="flex justify-between items-start mb-3 gap-2">
                <span className={`px-3 py-1 rounded-full text-[12px] font-black uppercase border flex items-center gap-1 ${PRIORITY_STYLE[a.data.priority] || PRIORITY_STYLE.Normal}`}>
                  {a.data.priority === 'Urgente' && <AlertTriangle size={12} />}
                  {a.data.priority || 'Normal'}
                </span>
                {isCoach && (
                  <button onClick={() => setDeleteTarget(a)} aria-label={`Apagar aviso ${a.data.title}`} className="text-slate-500 hover:text-red-400 p-1">
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
              <h3 className="text-lg font-black text-white uppercase italic tracking-tight mb-2 leading-tight">{a.data.title}</h3>
              <p className="text-slate-300 text-sm leading-relaxed mb-6 whitespace-pre-line">{a.data.content}</p>
              <div className="mt-auto pt-4 border-t border-white/5 flex justify-between items-center text-[12px] text-slate-400">
                <span className="font-bold truncate">{a.data.author || 'Técnico'}{teamName(a.teamId) ? ` · ${teamName(a.teamId)}` : ''}</span>
                <span className="font-mono">{formatDateTime(a.createdAt)}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="an-del-title" className="bg-surface border border-white/10 rounded-3xl p-6 md:p-8 w-full max-w-md shadow-2xl space-y-4">
            <h3 id="an-del-title" className="text-lg font-black text-white uppercase italic tracking-widest">Apagar aviso</h3>
            <p className="text-sm text-slate-300">Apagar <strong className="text-white">{deleteTarget.data.title}</strong> do mural? Os atletas deixam de ver. Não dá para desfazer.</p>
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

export default Announcements;
