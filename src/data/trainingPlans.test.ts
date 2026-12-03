// Testes das regras de treino: datas, carga e pesos da academia
import { describe, it, expect, vi } from 'vitest';
import {
  addDays, weekdayOf, sessionLoad, plannedLoad, exerciseKey, lastLoadsBefore, exerciseResults, planOccursOn,
} from './trainingPlans';
import { makeAnswer, makePlan } from '../utils/testHelpers';

vi.mock('../supabaseSync', () => ({ supabase: {} }));

describe('datas no fuso do aparelho', () => {
  it('addDays vira mês, ano e respeita ano bissexto', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('weekdayOf: 03/12/2026 é quinta (4)', () => {
    expect(weekdayOf('2026-12-03')).toBe(4);
  });
});

describe('carga (Foster)', () => {
  it('carga da sessão = PSE × minutos; falta vale 0', () => {
    expect(sessionLoad({ completed: true, rpe: 6, actualMinutes: 90 })).toBe(540);
    expect(sessionLoad({ completed: false, rpe: null, actualMinutes: null })).toBe(0);
  });

  it('meta = minutos previstos × PSE prevista; sem um dos dois, sem meta', () => {
    expect(plannedLoad({ plannedMinutes: 60, content: { plannedRpe: 5 } })).toBe(300);
    expect(plannedLoad({ plannedMinutes: 60, content: {} })).toBeNull();
    expect(plannedLoad({ plannedMinutes: null, content: { plannedRpe: 5 } })).toBeNull();
  });
});

describe('quem tem treino em qual dia', () => {
  const ctx = { athleteId: 'a', teamIds: new Set(['t1']), groupIds: new Set(['g1']) };

  it('respeita dias da semana, período e ajuste individual', () => {
    const plan = makePlan('p', 'Natação', { weekdays: [4], startDate: '2026-12-01', endDate: '2026-12-31' });
    expect(planOccursOn(plan, ctx, '2026-12-03')).toBe(true);  // quinta
    expect(planOccursOn(plan, ctx, '2026-12-04')).toBe(false); // sexta
    expect(planOccursOn(plan, ctx, '2027-01-07')).toBe(false); // depois do fim
    expect(planOccursOn({ ...plan, overrides: { a: [5] } }, ctx, '2026-12-04')).toBe(true);
  });

  it('plano de outro grupo, outro atleta ou outra equipe não aparece', () => {
    const base = { weekdays: [4], startDate: '2026-12-01' };
    expect(planOccursOn(makePlan('p', 'Natação', { ...base, targetGroupId: 'g2' }), ctx, '2026-12-03')).toBe(false);
    expect(planOccursOn(makePlan('p', 'Natação', { ...base, targetAthleteId: 'b' }), ctx, '2026-12-03')).toBe(false);
    expect(planOccursOn(makePlan('p', 'Natação', { ...base, teamId: 't2' }), ctx, '2026-12-03')).toBe(false);
  });
});

describe('pesos da academia (só grava o que mudou)', () => {
  it('exerciseKey ignora maiúsculas e espaços extras', () => {
    expect(exerciseKey('  Supino   Reto ')).toBe(exerciseKey('supino reto'));
  });

  it('lastLoadsBefore pega o último peso de cada exercício antes da data', () => {
    const history = [
      makeAnswer('g', 'a', '2026-11-01', 6, 30, { gymLoads: [{ name: 'Supino', kg: 40 }] }),
      makeAnswer('g', 'a', '2026-11-08', 6, 30, { gymLoads: [{ name: 'supino', kg: 45 }] }),
      makeAnswer('g', 'a', '2026-12-10', 6, 30, { gymLoads: [{ name: 'Supino', kg: 50 }] }), // depois
      makeAnswer('g', 'b', '2026-11-20', 6, 30, { gymLoads: [{ name: 'Supino', kg: 90 }] }), // outro atleta
    ];
    expect(lastLoadsBefore(history, 'a', '2026-12-03').get('supino')).toEqual({ kg: 45, date: '2026-11-08' });
  });

  it('mesmo dia: só entram as respostas enviadas antes ("*" = todas)', () => {
    const first = makeAnswer('g', 'a', '2026-12-03', 6, 30, { gymLoads: [{ name: 'Supino', kg: 50 }], submittedAt: '2026-12-03T10:00:00Z' });
    expect(lastLoadsBefore([first], 'a', '2026-12-03', '2026-12-03T09:00:00Z').has('supino')).toBe(false);
    expect(lastLoadsBefore([first], 'a', '2026-12-03', '*').get('supino')?.kg).toBe(50);
  });

  it('exerciseResults: peso repetido aparece como "igual à última vez"', () => {
    const plan = makePlan('g', 'Musculação', { content: { exercises: [
      { name: 'Supino', sets: '3', reps: '10' }, { name: 'Agachamento', sets: '4', reps: '8' },
    ] as any } });
    const before = makeAnswer('g', 'a', '2026-11-26', 6, 30, { gymLoads: [{ name: 'Supino', kg: 40 }] });
    const today = makeAnswer('g', 'a', '2026-12-03', 6, 30, { gymLoads: [{ name: 'Agachamento', kg: 60 }] });
    const [supino, agachamento] = exerciseResults(plan, today, [before, today]);
    expect(supino).toMatchObject({ kg: 40, previousKg: 40, same: true });
    expect(agachamento).toMatchObject({ kg: 60, previousKg: null, same: false });
  });
});
