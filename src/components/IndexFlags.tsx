import React from 'react';
import { checkIndexes, competitiveAge, categoryLabel, PoolKey, SEASON_LABEL, INDEX_SEASON, MIN_AGE_FAP } from '../utils/indexes';

// Bandeiras desenhadas com CSS (Brasil = índice CBDA, São Paulo = índice FAP)
export const BrazilFlag: React.FC = () => (
  <span className="inline-flex w-7 h-5 bg-[#009b3a] relative overflow-hidden items-center justify-center rounded-sm shadow-sm border border-white/10 shrink-0" title="Índice Brasileiro (CBDA)">
    <span className="w-[18px] h-[12px] bg-[#fedf00] [clip-path:polygon(50%_0%,100%_50%,50%_100%,0%_50%)]"></span>
    <span className="absolute w-[6px] h-[6px] bg-[#002776] rounded-full"></span>
  </span>
);

export const SPFlag: React.FC = () => (
  <span className="inline-flex w-7 h-5 bg-white relative overflow-hidden flex-col justify-between rounded-sm shadow-sm border border-white/10 shrink-0" title="Índice Paulista (FAP)">
    <span className="h-[2px] bg-black"></span>
    <span className="h-[2px] bg-black"></span>
    <span className="h-[2px] bg-black"></span>
    <span className="h-[2px] bg-black"></span>
    <span className="absolute top-0 left-0 w-3.5 h-3 bg-red-600 flex items-center justify-center">
      <span className="w-2 h-2 bg-white rounded-full"></span>
    </span>
  </span>
);

interface IndexPanelProps {
  time: string;                 // 00:56.45
  event: string;
  pool: PoolKey | null;         // null = águas abertas
  athlete: { gender?: 'M' | 'F'; birthDate?: string; category?: string } | null;
}

// Mostra quais índices o tempo alcança e quanto falta para os outros
export const IndexPanel: React.FC<IndexPanelProps> = ({ time, event, pool, athlete }) => {
  if (!pool) return <p className="text-[12px] text-slate-500">Águas abertas: sem índice de tempo.</p>;
  if (!athlete) return null;
  const age = competitiveAge(athlete.birthDate, athlete.category);
  const checks = checkIndexes(time, event, pool, athlete.gender || 'M', age);
  if (age < MIN_AGE_FAP) {
    return <p className="text-[12px] text-slate-500">{categoryLabel(age)} não tem índice (a categoria não tem campeonato).</p>;
  }
  if (checks.length === 0) {
    return <p className="text-[12px] text-slate-500">Sem índice cadastrado para esta prova na categoria {categoryLabel(age)} (piscina {pool}).</p>;
  }
  return (
    <div className="space-y-1.5">
      <p className="text-[12px] font-black text-slate-400 uppercase tracking-widest">
        Índices · {categoryLabel(age)} · piscina {pool}
      </p>
      <p className="text-[12px] text-slate-500">{INDEX_SEASON}</p>
      <ul className="space-y-1">
        {checks.map((c) => (
          <li key={`${c.org}-${c.season}-${c.meet ?? ''}`} className="flex items-center gap-2 text-[13px]">
            {c.org === 'CBDA' ? <BrazilFlag /> : <SPFlag />}
            <span className="text-slate-300">
              {c.meet ? `Troféu ${c.meet}` : `${c.org === 'CBDA' ? 'Brasileiro' : 'Paulista'} (${SEASON_LABEL[c.season]})`} <span className="font-mono text-slate-400">{c.target}</span>
            </span>
            {c.reached ? (
              <span className="font-black text-emerald-300">✓ alcança</span>
            ) : (
              <span className="font-bold text-amber-300">faltam {c.diff.toFixed(2)} s</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};
