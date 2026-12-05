import React, { useCallback, useEffect, useState } from 'react';
import { Link as LinkIcon, KeyRound, LogOut, Loader2, Users } from 'lucide-react';
import { AthleteTeam, loadAthleteTeams, joinTeam, leaveTeam } from '../data/teams';

interface AthleteTeamsProps {
  athleteId: string;
}

// Atleta entra numa equipe com o código que o técnico passou (vale 24 h)
const AthleteTeams: React.FC<AthleteTeamsProps> = ({ athleteId }) => {
  const [teams, setTeams] = useState<AthleteTeam[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [code, setCode] = useState('');
  const [confirmLeaveId, setConfirmLeaveId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);

  const reload = useCallback(async () => {
    const loaded = await loadAthleteTeams(athleteId);
    setLoadFailed(loaded === null);
    setTeams(loaded ?? []);
    setIsLoading(false);
  }, [athleteId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || isBusy) return;
    setIsBusy(true);
    setMessage(null);
    const error = await joinTeam(code);
    await reload();
    setIsBusy(false);
    if (error) {
      setMessage({ type: 'error', text: error });
    } else {
      setCode('');
      setMessage({ type: 'ok', text: 'Você entrou na equipe! Seu técnico já pode acompanhar seu diário.' });
    }
  };

  const handleLeave = async (teamId: string) => {
    setConfirmLeaveId(null);
    setIsBusy(true);
    setMessage(null);
    const error = await leaveTeam(teamId, athleteId);
    await reload();
    setIsBusy(false);
    setMessage(error ? { type: 'error', text: error } : { type: 'ok', text: 'Você saiu da equipe.' });
  };

  return (
    <div className="hud-card p-8 rounded-2xl border border-primary/20 shadow-2xl relative overflow-hidden bg-gradient-to-br from-primary/5 to-transparent space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-primary/20 rounded-lg text-primary shadow-inner">
          <LinkIcon size={20} />
        </div>
        <h3 className="text-lg font-black text-white italic uppercase tracking-widest">Minha equipe</h3>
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

      {isLoading ? (
        <p className="flex items-center gap-2 text-sm text-slate-400">
          <Loader2 size={16} className="animate-spin" /> Carregando...
        </p>
      ) : loadFailed ? (
        <p className="text-sm text-red-300">Não foi possível carregar suas equipes. Atualize a página (F5) e tente de novo.</p>
      ) : teams.length === 0 ? (
        <p className="text-sm text-slate-400">Você ainda não está em nenhuma equipe.</p>
      ) : (
        <ul className="space-y-3">
          {teams.map((t) => (
            <li key={t.id} className="p-4 rounded-xl bg-slate-950/60 border border-white/5 flex flex-col md:flex-row md:items-center gap-3">
              <div className="flex-1">
                <p className="font-black text-white flex items-center gap-2">
                  <Users size={16} className="text-primary" /> {t.name}
                </p>
                {t.coachName && <p className="text-xs text-slate-400 mt-1">Técnico: {t.coachName}</p>}
                {t.groupNames.length > 0 && (
                  <p className="text-xs text-slate-400 mt-1">Grupos: {t.groupNames.join(', ')}</p>
                )}
              </div>
              {confirmLeaveId === t.id ? (
                <div className="flex gap-2">
                  <button type="button" onClick={() => setConfirmLeaveId(null)} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-white/10 text-slate-300">
                    Cancelar
                  </button>
                  <button type="button" disabled={isBusy} onClick={() => handleLeave(t.id)} className="px-3 py-1.5 rounded-lg text-xs font-black bg-red-600 text-white">
                    Confirmar saída
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmLeaveId(t.id)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-red-300 hover:bg-red-500/10"
                >
                  <LogOut size={14} /> Sair da equipe
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleJoin} className="space-y-2">
        <label htmlFor="team-code" className="text-[12px] font-black text-slate-500 uppercase tracking-widest ml-1">
          Código da equipe
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              id="team-code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABCD-2345"
              maxLength={9}
              autoComplete="off"
              className="w-full pl-12 p-4 bg-slate-950 border border-white/10 rounded-xl font-black font-mono tracking-widest text-white outline-none focus:ring-2 focus:ring-primary shadow-sm"
            />
          </div>
          <button
            type="submit"
            disabled={isBusy || !code.trim()}
            className="px-6 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-widest hover:bg-sky-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isBusy ? <Loader2 size={16} className="animate-spin" /> : 'Entrar'}
          </button>
        </div>
        <p className="text-[12px] text-slate-500 leading-relaxed">
          Peça o código ao seu técnico. Ele vale por 24 horas. Ao entrar, o técnico passa a ver seu diário, seus tempos e seus testes.
        </p>
      </form>
    </div>
  );
};

export default AthleteTeams;
