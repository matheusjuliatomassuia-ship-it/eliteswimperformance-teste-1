import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Users, Plus, KeyRound, Copy, Check, RefreshCw, Layers, X, UserMinus, Loader2, Trash2 } from 'lucide-react';
import { AthleteProfile } from '../../types';
import {
  CoachTeam,
  loadCoachTeams,
  athletesFromTeams,
  createTeam,
  deleteTeam,
  generateInvite,
  removeAthleteFromTeam,
  createGroup,
  deleteGroup,
  setAthleteInGroup,
  setAthleteCategory,
} from '../data/teams';
import { MOCK_GROUPS } from '../../constants';
import { athleteCategory } from '../utils/category';

interface TeamManagerProps {
  coachId: string;
  onAthletesChange: (athletes: AthleteProfile[]) => void; // avisa o App quando a lista de atletas muda
}

// "ABCD2345" -> "ABCD-2345" (mais fácil de ler e ditar)
const formatCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

const formatUntil = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const TeamManager: React.FC<TeamManagerProps> = ({ coachId, onAthletesChange }) => {
  const [teams, setTeams] = useState<CoachTeam[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newGroupName, setNewGroupName] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [confirmDeleteTeam, setConfirmDeleteTeam] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);

  const reload = useCallback(async () => {
    const loaded = await loadCoachTeams(coachId);
    setTeams(loaded);
    onAthletesChange(athletesFromTeams(loaded));
    setSelectedTeamId((current) =>
      current && loaded.some((t) => t.id === current) ? current : loaded[0]?.id ?? null,
    );
    setIsLoading(false);
  }, [coachId, onAthletesChange]);

  useEffect(() => {
    reload();
  }, [reload]);

  const team = useMemo(() => teams.find((t) => t.id === selectedTeamId) ?? null, [teams, selectedTeamId]);

  // Executa uma ação no banco, mostra o erro (se houver) e recarrega a tela
  const run = async (action: () => Promise<string | null>, okText?: string) => {
    setIsBusy(true);
    setMessage(null);
    const error = await action();
    await reload();
    setIsBusy(false);
    if (error) setMessage({ type: 'error', text: error });
    else if (okText) setMessage({ type: 'ok', text: okText });
  };

  const handleCreateTeam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim()) return;
    run(async () => {
      const error = await createTeam(newTeamName);
      if (!error) setNewTeamName('');
      return error;
    }, 'Equipe criada.');
  };

  const handleGenerateCode = () => {
    if (!team) return;
    run(async () => {
      const result = await generateInvite(team.id);
      return typeof result === 'string' ? result : null;
    }, 'Código gerado. Ele vale por 24 horas.');
  };

  const handleCopy = async () => {
    if (!team?.invite) return;
    try {
      await navigator.clipboard.writeText(formatCode(team.invite.code));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage({ type: 'error', text: 'Não foi possível copiar. Selecione o código e copie manualmente.' });
    }
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!team || !newGroupName.trim()) return;
    run(async () => {
      const error = await createGroup(team.id, newGroupName);
      if (!error) setNewGroupName('');
      return error;
    });
  };

  const inputClass =
    'flex-1 min-w-0 p-3 bg-slate-950 border border-white/10 rounded-xl font-bold text-white text-sm outline-none focus:ring-2 focus:ring-primary';
  const buttonClass =
    'flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-widest hover:bg-sky-600 disabled:opacity-50 disabled:cursor-not-allowed';

  if (isLoading) {
    return (
      <div className="hud-card p-8 rounded-2xl border border-white/5 flex items-center gap-3 text-slate-400 text-sm">
        <Loader2 size={18} className="animate-spin" /> Carregando equipes...
      </div>
    );
  }

  return (
    <div className="hud-card p-6 md:p-8 rounded-2xl border border-white/5 shadow-2xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-primary/20 rounded-lg text-primary">
          <Users size={20} />
        </div>
        <h3 className="text-lg font-black text-white italic uppercase tracking-widest">Minhas equipes</h3>
      </div>

      {message && (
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
      )}

      {/* Seleção de equipe + criar nova */}
      <div className="flex flex-wrap gap-2">
        {teams.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setSelectedTeamId(t.id);
              setConfirmRemoveId(null);
              setConfirmDeleteTeam(false);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest border transition-all ${
              t.id === selectedTeamId
                ? 'bg-primary text-white border-primary'
                : 'bg-slate-900 text-slate-300 border-white/10 hover:border-primary/40'
            }`}
          >
            {t.name} <span className="opacity-70">({t.athletes.length})</span>
          </button>
        ))}
      </div>

      <form onSubmit={handleCreateTeam} className="flex gap-2">
        <label htmlFor="new-team" className="sr-only">Nome da nova equipe</label>
        <input
          id="new-team"
          type="text"
          value={newTeamName}
          onChange={(e) => setNewTeamName(e.target.value)}
          placeholder="Nova equipe (ex.: Juvenil)"
          className={inputClass}
        />
        <button type="submit" disabled={isBusy || !newTeamName.trim()} className={buttonClass}>
          <Plus size={16} /> Criar
        </button>
      </form>

      {teams.length === 0 && (
        <p className="text-sm text-slate-400">
          Você ainda não tem equipes. Crie a primeira acima e depois gere um código para os atletas entrarem.
        </p>
      )}

      {team && (
        <div className="space-y-6 pt-2 border-t border-white/5">
          {/* Código de convite */}
          <section className="bg-slate-950 border border-white/5 rounded-2xl p-5 space-y-3">
            <h4 className="text-xs font-black text-slate-300 uppercase tracking-widest flex items-center gap-2">
              <KeyRound size={14} className="text-primary" /> Código de convite · {team.name}
            </h4>
            {team.invite ? (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-3xl font-black font-mono tracking-[0.2em] text-white select-all">
                    {formatCode(team.invite.code)}
                  </span>
                  <button type="button" onClick={handleCopy} className="flex items-center gap-1 px-3 py-2 rounded-lg border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/5">
                    {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                    {copied ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
                <p className="text-xs text-slate-400">
                  Válido até <strong className="text-slate-200">{formatUntil(team.invite.expiresAt)}</strong>. Quem já entrou continua na equipe depois disso.
                </p>
                <button type="button" onClick={handleGenerateCode} disabled={isBusy} className="flex items-center gap-2 text-xs font-bold text-primary hover:underline disabled:opacity-50">
                  <RefreshCw size={14} /> Gerar novo código (o atual deixa de valer na hora)
                </button>
              </>
            ) : (
              <>
                <p className="text-sm text-slate-400">Nenhum código ativo. O código vale por 24 horas.</p>
                <button type="button" onClick={handleGenerateCode} disabled={isBusy} className={buttonClass}>
                  <KeyRound size={16} /> Gerar código
                </button>
              </>
            )}
          </section>

          {/* Grupos de treino */}
          <section className="space-y-3">
            <h4 className="text-xs font-black text-slate-300 uppercase tracking-widest flex items-center gap-2">
              <Layers size={14} className="text-primary" /> Grupos de treino
            </h4>
            <p className="text-xs text-slate-500">
              Separe os atletas por tipo de treino (ex.: Velocistas, Fundistas / Águas abertas). Cada atleta fica em um grupo só: escolher outro grupo tira do anterior.
            </p>
            <div className="flex flex-wrap gap-2">
              {team.groups.length === 0 && <span className="text-xs text-slate-500">Nenhum grupo ainda.</span>}
              {team.groups.map((g) => (
                <span key={g.id} className="flex items-center gap-2 pl-3 pr-1 py-1 rounded-lg bg-slate-900 border border-white/10 text-xs font-bold text-slate-200">
                  {g.name} <span className="text-slate-500">({g.athleteIds.length})</span>
                  <button
                    type="button"
                    aria-label={`Apagar grupo ${g.name}`}
                    title="Apagar grupo"
                    disabled={isBusy}
                    onClick={() => run(() => deleteGroup(g.id))}
                    className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-300"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
            <form onSubmit={handleCreateGroup} className="flex gap-2">
              <label htmlFor="new-group" className="sr-only">Nome do novo grupo</label>
              <input
                id="new-group"
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Novo grupo (ex.: Velocistas)"
                className={inputClass}
              />
              <button type="submit" disabled={isBusy || !newGroupName.trim()} className={buttonClass}>
                <Plus size={16} /> Criar grupo
              </button>
            </form>
          </section>

          {/* Atletas */}
          <section className="space-y-3">
            <h4 className="text-xs font-black text-slate-300 uppercase tracking-widest">
              Atletas da equipe ({team.athletes.length})
            </h4>
            {team.athletes.length === 0 ? (
              <p className="text-sm text-slate-400">Nenhum atleta ainda. Passe o código acima para eles entrarem pelo Perfil.</p>
            ) : (
              <ul className="divide-y divide-white/5 border border-white/5 rounded-2xl overflow-hidden">
                {team.athletes.map((a) => (
                  <li key={a.id} className="p-4 flex flex-col md:flex-row md:items-center gap-3 bg-slate-950/50">
                    <div className="md:w-72 md:shrink-0 min-w-0 space-y-1">
                      <span className="block font-black text-white text-sm truncate">{a.name}</span>
                      {(() => {
                        const auto = athleteCategory(a.birthDate, null);
                        return (
                          <label className="flex flex-wrap items-center gap-1 text-[12px] text-slate-400">
                            Categoria:
                            <select
                              value={a.category || ''}
                              disabled={isBusy}
                              onChange={(e) => run(() => setAthleteCategory(a.id, e.target.value), `Categoria de ${a.name} atualizada.`)}
                              aria-label={`Categoria de ${a.name}`}
                              className="bg-slate-900 text-white border border-white/10 rounded-lg px-2 py-1 text-[12px] max-w-full"
                            >
                              <option value="">{auto ? `Automática (${auto.name})` : 'Automática (sem data de nascimento)'}</option>
                              {MOCK_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                            </select>
                          </label>
                        );
                      })()}
                    </div>
                    <div className="flex flex-wrap gap-2 flex-1">
                      {team.groups.map((g) => {
                        const inGroup = g.athleteIds.includes(a.id);
                        return (
                          <button
                            key={g.id}
                            type="button"
                            aria-pressed={inGroup}
                            disabled={isBusy}
                            onClick={() => run(() => setAthleteInGroup(g.id, a.id, !inGroup))}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                              inGroup
                                ? 'bg-primary/20 border-primary text-white'
                                : 'bg-transparent border-white/10 text-slate-500 hover:text-slate-300'
                            }`}
                          >
                            {inGroup ? '✓ ' : ''}
                            {g.name}
                          </button>
                        );
                      })}
                    </div>
                    {confirmRemoveId === a.id ? (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setConfirmRemoveId(null)} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-white/10 text-slate-300">
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setConfirmRemoveId(null);
                            run(() => removeAthleteFromTeam(team.id, a.id), `${a.name} foi removido(a) da equipe.`);
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-black bg-red-600 text-white"
                        >
                          Confirmar remoção
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(a.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-red-300 hover:bg-red-500/10"
                      >
                        <UserMinus size={14} /> Remover
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Excluir equipe criada por engano (só se estiver vazia) */}
          <section className="border-t border-white/5 pt-4">
            {team.athletes.length > 0 ? (
              <p className="text-[12px] text-slate-500">Para excluir esta equipe, remova os atletas antes.</p>
            ) : confirmDeleteTeam ? (
              <div className="flex flex-wrap items-center gap-3 bg-red-500/10 border border-red-500/30 rounded-xl p-3">
                <span className="text-sm text-red-200">Excluir a equipe <strong>{team.name}</strong>? Não dá para desfazer.</span>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => run(async () => { const error = await deleteTeam(team.id); if (!error) setConfirmDeleteTeam(false); return error; }, 'Equipe excluída.')}
                  className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-black uppercase hover:bg-red-500 disabled:opacity-50"
                >
                  Excluir
                </button>
                <button type="button" onClick={() => setConfirmDeleteTeam(false)} className="px-3 py-2 rounded-lg border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/5">
                  Cancelar
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmDeleteTeam(true)} className="flex items-center gap-1 text-xs font-bold text-red-300 hover:text-red-200">
                <Trash2 size={14} /> Excluir equipe (criada por engano)
              </button>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default TeamManager;
