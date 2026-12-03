// Testes da prontidão (nota do dia e comparação com o normal do atleta)
import { describe, it, expect, vi } from 'vitest';
import { dailyScore, readinessOf } from './readiness';
import { makeLog, makeLogs } from './testHelpers';
import { addDays } from '../data/trainingPlans';

vi.mock('../supabaseSync', () => ({ supabase: {} })); // os cálculos não usam o banco

const TODAY = '2026-12-03';
// Dia ruim: dormiu bem, mas o resto está péssimo
const BAD_DAY = { sleepQuality: 2, mood: 2, stress: 9, fatigue: 9, soreness: 9 };

describe('dailyScore (nota do dia, 0 a 100)', () => {
  it('dia bom do exemplo dá 80', () => {
    expect(dailyScore(makeLog('a', TODAY))).toBe(80);
  });

  it('tudo no melhor valor dá 100 e tudo no pior dá 0', () => {
    const best = makeLog('a', TODAY, { sleepHours: 9, sleepQuality: 10, mood: 10, stress: 1, fatigue: 1, soreness: 1 });
    const worst = makeLog('a', TODAY, { sleepHours: 3, sleepQuality: 1, mood: 1, stress: 10, fatigue: 10, soreness: 10 });
    expect(dailyScore(best)).toBe(100);
    expect(dailyScore(worst)).toBe(0);
  });

  it('sono: 8 h ou mais conta cheio; 4 h ou menos conta zero', () => {
    const eight = dailyScore(makeLog('a', TODAY, { sleepHours: 8 }));
    const ten = dailyScore(makeLog('a', TODAY, { sleepHours: 10 }));
    const four = dailyScore(makeLog('a', TODAY, { sleepHours: 4 }));
    const two = dailyScore(makeLog('a', TODAY, { sleepHours: 2 }));
    expect(ten).toBe(eight);
    expect(two).toBe(four);
    expect(four!).toBeLessThan(eight!);
  });

  it('sem bem-estar enviado não tem nota', () => {
    const empty = makeLog('a', TODAY, { wellbeingSubmittedAt: undefined, sleepQuality: 0, mood: 0 });
    expect(dailyScore(empty)).toBeNull();
  });
});

describe('readinessOf (comparação com o normal de 14 dias)', () => {
  it('com menos de 7 diários anteriores fica "calibrando"', () => {
    const logs = makeLogs('a', TODAY, 7); // hoje + 6 anteriores
    const r = readinessOf(logs, 'a', TODAY)!;
    expect(r.status).toBe('calibrando');
    expect(r.logs).toBe(6);
    expect(r.average).toBeNull();
  });

  it('dia igual ao normal fica "normal"', () => {
    const r = readinessOf(makeLogs('a', TODAY, 15), 'a', TODAY)!;
    expect(r.status).toBe('normal');
    expect(r.average).toBe(80);
    expect(r.diff).toBe(0);
    expect(r.logs).toBe(14);
  });

  it('dia muito pior que o normal fica "abaixo"', () => {
    const logs = [...makeLogs('a', addDays(TODAY, -1), 14), makeLog('a', TODAY, BAD_DAY)];
    const r = readinessOf(logs, 'a', TODAY)!;
    expect(r.score).toBe(26);
    expect(r.status).toBe('abaixo');
    expect(r.diff).toBe(-54);
    expect(r.pain).toBe(9);
  });

  it('queda pequena (menos de 5 pontos) continua "normal"', () => {
    const logs = [...makeLogs('a', addDays(TODAY, -1), 14), makeLog('a', TODAY, { sleepQuality: 6 })];
    expect(readinessOf(logs, 'a', TODAY)!.status).toBe('normal');
  });

  it('diários com mais de 14 dias não entram no normal', () => {
    const old = makeLogs('a', addDays(TODAY, -20), 10);
    const r = readinessOf([...old, makeLog('a', TODAY)], 'a', TODAY)!;
    expect(r.status).toBe('calibrando');
    expect(r.logs).toBe(0);
  });

  it('diários de outro atleta não contam', () => {
    const logs = [...makeLogs('b', addDays(TODAY, -1), 14), makeLog('a', TODAY)];
    expect(readinessOf(logs, 'a', TODAY)!.logs).toBe(0);
  });

  it('urina 4 ou mais avisa para beber água', () => {
    expect(readinessOf([makeLog('a', TODAY, { urineColor: 4 })], 'a', TODAY)!.darkUrine).toBe(true);
    expect(readinessOf([makeLog('a', TODAY, { urineColor: 3 })], 'a', TODAY)!.darkUrine).toBe(false);
  });

  it('sem diário no dia pedido devolve null', () => {
    expect(readinessOf([makeLog('a', TODAY)], 'a', addDays(TODAY, -1))).toBeNull();
  });
});
