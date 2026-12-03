// Testes da carga semanal (ACWR, monotonia, strain e metragem)
import { describe, it, expect, vi } from 'vitest';
import { weeklyLoad, MONOTONY_MAX } from './weeklyLoad';
import { makeAnswer, makePlan } from './testHelpers';
import { addDays, SessionFeedback } from '../data/trainingPlans';

vi.mock('../supabaseSync', () => ({ supabase: {} }));

const END = '2026-12-03';
const WATER = makePlan('agua', 'Natação', { plannedVolumeM: 3000 });
const GYM = makePlan('academia', 'Musculação');
const PLANS = [WATER, GYM];

// Uma resposta por dia, de "from" dias atrás até "to" dias atrás, com a carga pedida (PSE 5 × minutos)
const daily = (from: number, to: number, load: number, planId = 'academia'): SessionFeedback[] =>
  Array.from({ length: from - to + 1 }, (_, i) => makeAnswer(planId, 'a', addDays(END, -(from - i)), 5, load / 5));

describe('weeklyLoad', () => {
  it('soma a carga dos 7 dias (PSE × minutos)', () => {
    const w = weeklyLoad([makeAnswer('academia', 'a', END, 5, 60)], PLANS, 'a', END);
    expect(w.acute).toBe(300);
    expect(w.sessions).toBe(1);
  });

  it('sem 3 semanas de histórico não calcula ACWR', () => {
    const w = weeklyLoad(daily(13, 0, 100), PLANS, 'a', END);
    expect(w.acwr).toBeNull();
    expect(w.acwrStatus).toBe('sem-dados');
  });

  it('carga igual por 4 semanas dá ACWR 1 ("ok")', () => {
    const w = weeklyLoad(daily(27, 0, 100), PLANS, 'a', END);
    expect(w.acute).toBe(700);
    expect(w.chronic).toBe(700);
    expect(w.acwr).toBe(1);
    expect(w.acwrStatus).toBe('ok');
  });

  it('semana muito mais pesada que as anteriores dá ACWR alto', () => {
    const w = weeklyLoad([...daily(27, 7, 50), ...daily(6, 0, 200)], PLANS, 'a', END);
    expect(w.acute).toBe(1400);
    expect(w.acwr).toBe(2.29);
    expect(w.acwrStatus).toBe('alto');
  });

  it('semana bem mais leve dá ACWR baixo', () => {
    const w = weeklyLoad([...daily(27, 7, 200), ...daily(6, 0, 50)], PLANS, 'a', END);
    expect(w.acwrStatus).toBe('baixo');
  });

  it('todos os dias iguais: monotonia no máximo (10), sem dar infinito', () => {
    const w = weeklyLoad(daily(6, 0, 100), PLANS, 'a', END);
    expect(w.monotony).toBe(MONOTONY_MAX);
    expect(w.strain).toBe(7000);
  });

  it('um treino só na semana: monotonia baixa', () => {
    const w = weeklyLoad([makeAnswer('academia', 'a', END, 5, 60)], PLANS, 'a', END);
    expect(w.monotony).toBe(0.41);
    expect(w.strain).toBe(122);
  });

  it('semana sem treino: sem monotonia', () => {
    const w = weeklyLoad([], PLANS, 'a', END);
    expect(w.acute).toBe(0);
    expect(w.monotony).toBeNull();
  });

  it('não conta faltas, outros atletas nem datas depois do fim', () => {
    const answers = [
      makeAnswer('academia', 'a', END, 5, 60),
      makeAnswer('academia', 'a', END, 5, 60, { completed: false, rpe: null, actualMinutes: null, skipReason: 'Falta' }),
      makeAnswer('academia', 'b', END, 9, 120),
      makeAnswer('academia', 'a', addDays(END, 1), 9, 120),
    ];
    expect(weeklyLoad(answers, PLANS, 'a', END).acute).toBe(300);
  });

  it('metragem: só treinos de água feitos, pela metragem prevista', () => {
    const pool = makePlan('agua2', 'Natação', {
      content: { pool: { warmUp: [{ distance: 400 }], preSet: [], mainSet: [{ distance: 1000 }, { distance: '600' }], coolDown: [{ distance: 200 }] } as any },
    });
    const answers = [
      makeAnswer('agua', 'a', END, 5, 60),
      makeAnswer('agua2', 'a', END, 5, 60),
      makeAnswer('academia', 'a', END, 5, 60),
    ];
    expect(weeklyLoad(answers, [...PLANS, pool], 'a', END).meters).toBe(3000 + 2200);
  });
});
