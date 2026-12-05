import React, { useEffect, useState } from 'react';
import { PhysicalAssessment, AthleteProfile } from '../../types';
import { Ruler, Weight, User, Calendar, Save, Trash2, Plus, ArrowRight, ClipboardList, Activity, Zap, TrendingUp, Info, X } from 'lucide-react';
import { todayStr, formatDateBr } from '../data/trainingPlans';

interface AssessmentsProps {
  userRole: string;
  assessments: PhysicalAssessment[];
  athletes: AthleteProfile[];
  onAddAssessment: (a: PhysicalAssessment) => Promise<string | null>;   // devolve mensagem de erro ou null
  onDeleteAssessment: (id: string) => Promise<string | null>;
  currentUserId?: string;
}

// Valor medido com unidade; 0 ou vazio = teste não feito (antes aparecia "0cm")
const withUnit = (v: number | undefined | null, unit: string) => (v ? `${v}${unit}` : '—');

const emptyAssessment = (): Partial<PhysicalAssessment> => ({
  date: todayStr(),
  wellsBench: 0,
  shoulderMobilityLeft: 3,
  shoulderMobilityRight: 3,
  t12Test: 0,
  medBallThrow: 0,
  height: 0,
  weight: 0,
  wingspan: 0,
  skinfolds: { tricepital: 0, subescapular: 0, bicepital: 0, peitoral: 0, axilar: 0, suprailiaca: 0, abdominal: 0, coxa: 0, panturrilha: 0 }
});

const Assessments: React.FC<AssessmentsProps> = ({ userRole, assessments, athletes, onAddAssessment, onDeleteAssessment, currentUserId }) => {
  const [viewState, setViewState] = useState<'list' | 'form'>('list');
  const [selectedAthleteId, setSelectedAthleteId] = useState<string>(athletes[0]?.id || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  // Os atletas chegam depois de a tela abrir: escolhe o primeiro quando a lista carrega
  useEffect(() => {
    if (!athletes.some(a => a.id === selectedAthleteId)) setSelectedAthleteId(athletes[0]?.id || '');
  }, [athletes, selectedAthleteId]);

  const [form, setForm] = useState<Partial<PhysicalAssessment>>({
    date: todayStr(),
    wellsBench: 0,
    shoulderMobilityLeft: 3,
    shoulderMobilityRight: 3,
    t12Test: 0,
    medBallThrow: 0,
    height: 0,
    weight: 0,
    wingspan: 0,
    skinfolds: { tricepital: 0, subescapular: 0, bicepital: 0, peitoral: 0, axilar: 0, suprailiaca: 0, abdominal: 0, coxa: 0, panturrilha: 0 }
  });

  const isCoach = userRole === 'Coach';
  
  // Lógica de Identidade: Se for Atleta, ele trava no seu ID. Se for Coach, usa o seletor.
  const athleteIdToFilter = isCoach ? selectedAthleteId : currentUserId;
  
  const filteredAssessments = assessments
    .filter(a => a.athleteId === athleteIdToFilter)
    .sort((a, b) => b.date.localeCompare(a.date));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!athleteIdToFilter) return setMessage({ type: 'error', text: 'Escolha o atleta.' });
    if (!form.date || form.date > todayStr()) return setMessage({ type: 'error', text: 'Informe a data da avaliação (não pode ser no futuro).' });

    const newAssessment: PhysicalAssessment = {
      ...form,
      id: '',
      athleteId: athleteIdToFilter,
    } as PhysicalAssessment;

    setSaving(true);
    const problem = await onAddAssessment(newAssessment);
    setSaving(false);
    if (problem) return setMessage({ type: 'error', text: problem });
    setForm(emptyAssessment());
    setViewState('list');
    setMessage({ type: 'ok', text: 'Avaliação salva. O atleta já pode ver na aba Testes.' });
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Apagar esta avaliação? Não dá para desfazer.')) return;
    const problem = await onDeleteAssessment(id);
    setMessage(problem ? { type: 'error', text: problem } : { type: 'ok', text: 'Avaliação apagada.' });
  };

  const sumSkinfolds = (folds: PhysicalAssessment['skinfolds']) => {
    return Object.values(folds).reduce((a, b) => a + b, 0);
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      
      {/* HEADER SECTION */}
      <div className="bg-surface p-6 rounded-xl border border-white/5 shadow-sm flex flex-col md:flex-row justify-between items-center gap-4">
        <div>
          <h2 className="text-2xl font-black text-white italic uppercase tracking-tight flex items-center">
            <ClipboardList className="mr-2 text-primary" /> Avaliações Físicas
          </h2>
          <p className="text-slate-400 text-sm">{isCoach ? 'Gestão de performance física da equipe.' : 'Seus resultados de testes e medidas antropométricas.'}</p>
        </div>

        {isCoach && viewState === 'list' && (
          <div className="flex gap-4 w-full md:w-auto">
             <div className="flex flex-col flex-1">
                <span className="text-[12px] font-black text-slate-400 uppercase ml-1 mb-1">Escolher Atleta</span>
                <select 
                  value={selectedAthleteId}
                  onChange={(e) => setSelectedAthleteId(e.target.value)}
                  className="p-2 bg-slate-950 border border-white/10 rounded-lg text-sm font-bold outline-none focus:ring-2 focus:ring-primary min-w-[200px] text-white"
                >
                  {athletes.map(a => <option key={a.id} value={a.id} className="bg-slate-950 text-white">{a.name}</option>)}
                </select>
             </div>
             <button 
              onClick={() => { setViewState('form'); setMessage(null); }}
              disabled={athletes.length === 0}
              className="bg-primary text-white font-black px-6 py-2 rounded-lg hover:bg-sky-600 transition-colors flex items-center shadow-sm self-end"
             >
               <Plus size={18} className="mr-2" /> Nova Avaliação
             </button>
          </div>
        )}

        {isCoach && viewState === 'form' && (
          <button 
            onClick={() => setViewState('list')}
            className="text-slate-400 hover:text-white font-bold text-sm underline flex items-center"
          >
            <X size={16} className="mr-1" /> Cancelar Registro
          </button>
        )}
      </div>

      {message && (
        <p role={message.type === 'error' ? 'alert' : 'status'} className={`text-sm font-bold ${message.type === 'error' ? 'text-red-500' : 'text-emerald-500'}`}>{message.text}</p>
      )}
      {isCoach && athletes.length === 0 && <p className="text-sm text-amber-500">Nenhum atleta na equipe ainda. Os atletas entram com o código de convite.</p>}

      {/* COACH FORM VIEW */}
      {isCoach && viewState === 'form' ? (
        <form onSubmit={handleSave} className="bg-surface rounded-xl border border-white/10 overflow-hidden shadow-lg animate-in slide-in-from-bottom-4">
           <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
              <div className="flex items-center">
                <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center mr-4">
                   <User className="text-primary" />
                </div>
                <div>
                   <h3 className="font-bold uppercase tracking-widest text-xs">Avaliando: {athletes.find(a => a.id === selectedAthleteId)?.name}</h3>
                   <p className="text-[12px] text-slate-400">Lançar resultado de teste físico</p>
                </div>
              </div>
              <input 
                type="date" 
                value={form.date} 
                onChange={e => setForm({...form, date: e.target.value})}
                className="bg-slate-950 border border-white/10 rounded px-3 py-1 text-sm outline-none focus:ring-1 focus:ring-primary text-white font-bold"
              />
           </div>

           <div className="p-8 grid grid-cols-1 lg:grid-cols-3 gap-12">
              {/* Coluna 1: Testes Físicos */}
              <div className="space-y-6">
                 <h4 className="font-black text-white uppercase text-xs border-b border-white/10 pb-2 flex items-center">
                   <Zap size={16} className="mr-2 text-amber-500" /> Testes Funcionais
                 </h4>
                 <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Banco de Wells (cm)</label>
                    <input type="number" step="0.1" value={form.wellsBench || ''} placeholder="0" onChange={e => setForm({...form, wellsBench: Number(e.target.value)})} className="w-full p-2 border border-white/10 rounded bg-slate-950 text-white font-mono font-bold" />
                 </div>
                 <div className="grid grid-cols-2 gap-4">
                    <div>
                       <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Mob. Ombro E (1-5)</label>
                       <select value={form.shoulderMobilityLeft || ''} onChange={e => setForm({...form, shoulderMobilityLeft: Number(e.target.value)})} className="w-full p-2 border border-white/10 rounded bg-slate-950 text-white font-bold">
                          {[1,2,3,4,5].map(n => <option key={n} value={n} className="bg-slate-950 text-white">{n}</option>)}
                       </select>
                    </div>
                    <div>
                       <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Mob. Ombro D (1-5)</label>
                       <select value={form.shoulderMobilityRight || ''} onChange={e => setForm({...form, shoulderMobilityRight: Number(e.target.value)})} className="w-full p-2 border border-white/10 rounded bg-slate-950 text-white font-bold">
                          {[1,2,3,4,5].map(n => <option key={n} value={n} className="bg-slate-950 text-white">{n}</option>)}
                       </select>
                    </div>
                 </div>
                 <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Teste T12 (metros)</label>
                    <input type="number" value={form.t12Test || ''} onChange={e => setForm({...form, t12Test: Number(e.target.value)})} className="w-full p-2 border border-white/10 rounded bg-slate-950 text-white font-mono font-bold" placeholder="Ex: 850" />
                 </div>
                 <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Med. Ball Throw (m)</label>
                    <input type="number" step="0.01" value={form.medBallThrow || ''} placeholder="0" onChange={e => setForm({...form, medBallThrow: Number(e.target.value)})} className="w-full p-2 border border-white/10 rounded bg-slate-950 text-white font-mono font-bold" />
                 </div>
              </div>

              {/* Coluna 2: Antropometria */}
              <div className="space-y-6">
                 <h4 className="font-black text-white uppercase text-xs border-b border-white/10 pb-2 flex items-center">
                   <Ruler size={16} className="mr-2 text-primary" /> Antropometria
                 </h4>
                 <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Altura (cm)</label>
                    <input type="number" step="0.1" value={form.height || ''} placeholder="0" onChange={e => setForm({...form, height: Number(e.target.value)})} className="w-full p-2 border border-white/10 rounded bg-slate-950 text-white font-mono font-bold" />
                 </div>
                 <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Peso (kg)</label>
                    <input type="number" step="0.1" value={form.weight || ''} placeholder="0" onChange={e => setForm({...form, weight: Number(e.target.value)})} className="w-full p-2 border border-white/10 rounded bg-slate-950 text-white font-mono font-bold" />
                 </div>
                 <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Envergadura (cm)</label>
                    <input type="number" step="0.1" value={form.wingspan || ''} placeholder="0" onChange={e => setForm({...form, wingspan: Number(e.target.value)})} className="w-full p-2 border border-white/10 rounded bg-slate-950 text-white font-mono font-bold" />
                 </div>
              </div>

              {/* Coluna 3: Dobras Cutâneas */}
              <div className="space-y-4">
                 <h4 className="font-black text-white uppercase text-xs border-b border-white/10 pb-2 flex items-center">
                   <Activity size={16} className="mr-2 text-emerald-500" /> Dobras Cutâneas (mm)
                 </h4>
                 <div className="grid grid-cols-2 gap-3">
                    {Object.keys(form.skinfolds!).map((fold) => (
                      <div key={fold}>
                        <label className="block text-[12px] font-bold text-slate-400 uppercase mb-1">{fold}</label>
                        <input 
                          type="number" 
                          step="0.1"
                          value={(form.skinfolds as any)[fold] || ''}
                          placeholder="0" 
                          onChange={e => setForm({
                            ...form, 
                            skinfolds: { ...form.skinfolds!, [fold]: Number(e.target.value) }
                          })}
                          className="w-full p-1.5 border border-white/10 rounded bg-slate-950 text-sm font-mono text-white font-bold"
                        />
                      </div>
                    ))}
                 </div>
                 <div className="mt-6 p-4 bg-emerald-500/10 rounded-lg border border-emerald-500/30">
                    <span className="block text-[12px] font-bold text-emerald-600 uppercase">Somatório Σ 9 dobras</span>
                    <span className="text-2xl font-black text-emerald-300 font-mono">{sumSkinfolds(form.skinfolds!)} mm</span>
                 </div>
              </div>
           </div>

           <div className="p-6 bg-slate-900/60 border-t border-white/10 flex justify-end">
              <button type="submit" disabled={saving} className="bg-slate-900 text-white font-black px-10 py-3 rounded-lg hover:bg-black shadow-lg flex items-center uppercase text-xs tracking-widest disabled:opacity-50">
                <Save size={18} className="mr-2" /> {saving ? 'Salvando...' : 'Salvar Avaliação'}
              </button>
           </div>
        </form>
      ) : (
        /* LIST VIEW / ATHLETE VIEW */
        <div className="grid grid-cols-1 gap-6">
          {filteredAssessments.length > 0 && (
            <div className="bg-surface rounded-xl border border-white/10 overflow-hidden shadow-sm animate-in slide-in-from-top-4">
               <div className="p-4 bg-slate-900/60 border-b border-white/10 flex justify-between items-center">
                  <h3 className="font-bold text-white text-sm uppercase italic">Resumo Técnico ({formatDateBr(filteredAssessments[0].date)})</h3>
                  <div className="flex items-center gap-2">
                     <span className="text-[12px] font-black text-slate-400 uppercase">{athletes.length > 0 && <>Atleta: {athletes.find(a => a.id === athleteIdToFilter)?.name}</>}</span>
                     <TrendingUp size={18} className="text-primary" />
                  </div>
               </div>
               
               <div className="p-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
                  <div className="text-center p-4 rounded-lg bg-slate-900/60 border border-white/5">
                    <span className="block text-[12px] text-slate-400 font-bold uppercase mb-1">Flex (Wells)</span>
                    <span className="text-xl font-black text-white font-mono">{withUnit(filteredAssessments[0].wellsBench, 'cm')}</span>
                  </div>
                  <div className="text-center p-4 rounded-lg bg-slate-900/60 border border-white/5">
                    <span className="block text-[12px] text-slate-400 font-bold uppercase mb-1">Res. (T12)</span>
                    <span className="text-xl font-black text-primary font-mono">{withUnit(filteredAssessments[0].t12Test, 'm')}</span>
                  </div>
                  <div className="text-center p-4 rounded-lg bg-slate-900/60 border border-white/5">
                    <span className="block text-[12px] text-slate-400 font-bold uppercase mb-1">Lanç. MedBall</span>
                    <span className="text-xl font-black text-amber-600 font-mono">{withUnit(filteredAssessments[0].medBallThrow, 'm')}</span>
                  </div>
                  <div className="text-center p-4 rounded-lg bg-slate-900/60 border border-white/5">
                    <span className="block text-[12px] text-slate-400 font-bold uppercase mb-1">Peso / Estatura</span>
                    <span className="text-sm font-black text-white font-mono">{withUnit(filteredAssessments[0].weight, 'kg')} / {withUnit(filteredAssessments[0].height, 'cm')}</span>
                  </div>
                  <div className="text-center p-4 rounded-lg bg-slate-900/60 border border-white/5">
                    <span className="block text-[12px] text-slate-400 font-bold uppercase mb-1">Envergadura</span>
                    <span className="text-xl font-black text-white font-mono">{withUnit(filteredAssessments[0].wingspan, 'cm')}</span>
                  </div>
                  <div className="text-center p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
                    <span className="block text-[12px] text-emerald-600 font-bold uppercase mb-1">Σ Dobras</span>
                    <span className="text-xl font-black text-emerald-300 font-mono">{withUnit(sumSkinfolds(filteredAssessments[0].skinfolds), 'mm')}</span>
                  </div>
               </div>
            </div>
          )}

          <div className="bg-surface rounded-xl border border-white/5 shadow-sm overflow-hidden">
             <div className="p-4 bg-surface border-b border-white/10 flex items-center justify-between">
                <h3 className="font-bold text-white uppercase text-xs italic tracking-widest">Histórico de avaliações</h3>
                <span className="text-[12px] text-slate-400 font-mono">{filteredAssessments.length} {filteredAssessments.length === 1 ? 'registro' : 'registros'}</span>
             </div>
             {filteredAssessments.length === 0 ? (
                <p className="px-6 py-12 text-center text-slate-400 italic text-sm">Nenhuma avaliação física registrada para este perfil.</p>
             ) : (
             <>
             {/* Celular: um cartão por avaliação */}
             <ul className="sm:hidden divide-y divide-white/5">
                {filteredAssessments.map(a => (
                  <li key={a.id} className="p-4 space-y-2">
                     <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-200 italic">{formatDateBr(a.date)}</span>
                        {isCoach && (
                          <button onClick={() => handleDelete(a.id)} aria-label="Excluir avaliação" className="p-2 text-slate-300 hover:text-red-500 transition-colors"><Trash2 size={16}/></button>
                        )}
                     </div>
                     <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
                        <dt className="text-slate-400">Peso / envergadura</dt><dd className="font-mono text-slate-200">{withUnit(a.weight, 'kg')} | {withUnit(a.wingspan, 'cm')}</dd>
                        <dt className="text-slate-400">Σ dobras</dt><dd className="font-mono font-bold text-emerald-400">{withUnit(sumSkinfolds(a.skinfolds), 'mm')}</dd>
                        <dt className="text-slate-400">Wells</dt><dd className="font-mono text-slate-200">{withUnit(a.wellsBench, 'cm')}</dd>
                        <dt className="text-slate-400">T12</dt><dd className="font-mono text-primary">{withUnit(a.t12Test, 'm')}</dd>
                        <dt className="text-slate-400">Medicine ball</dt><dd className="font-mono text-amber-400">{withUnit(a.medBallThrow, 'm')}</dd>
                     </dl>
                  </li>
                ))}
             </ul>
             <div className="hidden sm:block overflow-x-auto">
                <table className="min-w-full divide-y divide-white/5">
                   <thead className="bg-slate-900/60">
                      <tr>
                        <th className="px-6 py-3 text-left text-[12px] font-black text-slate-400 uppercase tracking-widest">Data</th>
                        <th className="px-6 py-3 text-center text-[12px] font-black text-slate-400 uppercase tracking-widest">Peso / Env.</th>
                        <th className="px-6 py-3 text-center text-[12px] font-black text-slate-400 uppercase tracking-widest">Σ Dobras</th>
                        <th className="px-6 py-3 text-center text-[12px] font-black text-slate-400 uppercase tracking-widest">Wells</th>
                        <th className="px-6 py-3 text-center text-[12px] font-black text-slate-400 uppercase tracking-widest">T12</th>
                        <th className="px-6 py-3 text-center text-[12px] font-black text-slate-400 uppercase tracking-widest">MedBall</th>
                        {isCoach && <th className="px-6 py-3 text-right text-[12px] font-black text-slate-400 uppercase tracking-widest">Ação</th>}
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-white/5 bg-surface">
                      {filteredAssessments.map(a => (
                        <tr key={a.id} className="hover:bg-white/5 transition-colors">
                           <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-slate-200 italic">{formatDateBr(a.date)}</td>
                           <td className="px-6 py-4 text-center font-mono text-xs text-slate-300">{withUnit(a.weight, 'kg')} | {withUnit(a.wingspan, 'cm')}</td>
                           <td className="px-6 py-4 text-center font-mono font-bold text-emerald-400">{withUnit(sumSkinfolds(a.skinfolds), 'mm')}</td>
                           <td className="px-6 py-4 text-center font-mono font-bold text-slate-300">{withUnit(a.wellsBench, 'cm')}</td>
                           <td className="px-6 py-4 text-center font-mono font-bold text-primary">{withUnit(a.t12Test, 'm')}</td>
                           <td className="px-6 py-4 text-center font-mono font-bold text-amber-400">{withUnit(a.medBallThrow, 'm')}</td>
                           {isCoach && (
                             <td className="px-6 py-4 text-right">
                               <button onClick={() => handleDelete(a.id)} className="p-2 text-slate-300 hover:text-red-500 transition-colors"><Trash2 size={16}/></button>
                             </td>
                           )}
                        </tr>
                      ))}
                   </tbody>
                </table>
             </div>
             </>
             )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Assessments;