// Testes da aba "Minha evolução" / "Atletas"
import { describe, it, expect, vi } from 'vitest';
import { readinessSeries, weeklySeries, gymExercises, gymSeries, timeSummaries, daysBetween } from './evolution';
import { makeAnswer, makeLog, makePlan } from './testHelpers';
import { SwimTime } from '../../types';

vi.mock('../supabaseSync', () => ({ supabase: {} }));

const TODAY = '2026-12-03';
const PLANS = [makePlan('agua', 'Natação', { plannedVolumeM: 4000 }), makePlan('academia', 'Musculação')];

describe('daysBetween', () => {
  it('lista todos os dias, inclusive virando o mês', () => {
    expect(daysBetween('2026-11-29', '2026-12-02')).toEqual(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
  });
});

describe('readinessSeries', () => {
  it('um ponto por dia; dia sem diário fica vazio', () => {
    const series = readinessSeries([makeLog('a', '2026-12-01'), makeLog('a', TODAY)], 'a', '2026-12-01', TODAY);
    expect(series.map((p) => p.score)).toEqual([80, null, 80]);
    expect(series[0].label).toBe('01/12');
  });

  it('ignora outros atletas', () => {
    const series = readinessSeries([makeLog('b', TODAY)], 'a', TODAY, TODAY);
    expect(series[0].score).toBeNull();
  });
});

describe('weeklySeries', () => {
  const answers = [
    makeAnswer('agua', 'a', TODAY, 5, 60),            // água 300
    makeAnswer('academia', 'a', '2026-12-02', 6, 30), // seco 180
    makeAnswer('academia', 'a', '2026-11-30', 6, 30), // seco 180
    makeAnswer('agua', 'a', '2026-11-26', 4, 60),     // semana anterior: água 240
    makeAnswer('agua', 'b', TODAY, 9, 120),           // outro atleta
  ];

  it('blocos de 7 dias terminando hoje, separando água e seco', () => {
    const weeks = weeklySeries(answers, PLANS, 'a', TODAY, 2);
    expect(weeks.map((w) => w.label)).toEqual(['20/11–26/11', '27/11–03/12']);
    expect(weeks[1]).toMatchObject({ water: 300, dry: 360, total: 660, meters: 4000, sessions: 3 });
    expect(weeks[0]).toMatchObject({ water: 240, dry: 0, total: 240, meters: 4000, sessions: 1 });
  });

  it('cria uma linha por semana pedida, mesmo sem treino', () => {
    expect(weeklySeries([], PLANS, 'a', TODAY, 12)).toHaveLength(12);
  });
});

describe('pesos da academia', () => {
  const history = [
    makeAnswer('academia', 'a', '2026-11-10', 6, 30, { gymLoads: [{ name: 'Supino', kg: 35 }] }),
    makeAnswer('academia', 'a', '2026-12-02', 6, 30, { gymLoads: [{ name: 'supino ', kg: 40 }] }),
    makeAnswer('academia', 'a', '2026-11-30', 6, 30, { gymLoads: [{ name: 'Agachamento', kg: 60 }] }),
    makeAnswer('academia', 'b', '2026-11-30', 6, 30, { gymLoads: [{ name: 'Remada', kg: 50 }] }),
  ];

  it('lista os exercícios do atleta sem repetir (maiúsculas e espaços não importam)', () => {
    expect(gymExercises(history, 'a')).toEqual(['Agachamento', 'Supino']);
  });

  it('o peso de antes do período vale no começo; a linha vai até hoje', () => {
    const g = gymSeries(history, 'a', 'SUPINO', '2026-11-20', TODAY);
    expect(g.firstKg).toBe(35);
    expect(g.lastKg).toBe(40);
    expect(g.points).toHaveLength(14);
    expect(g.points[0].kg).toBe(35);
    expect(g.points[g.points.length - 1].kg).toBe(40);
    expect(g.points.filter((p) => p.changed).map((p) => p.date)).toEqual(['2026-12-02']);
  });

  it('antes do primeiro peso registrado o dia fica vazio', () => {
    const g = gymSeries(history, 'a', 'Agachamento', '2026-11-20', TODAY);
    expect(g.points[0].kg).toBeNull();
    expect(g.firstKg).toBe(60);
    expect(g.lastKg).toBe(60);
  });

  it('duas mudanças no mesmo dia: vale a última', () => {
    const sameDay = [
      makeAnswer('academia', 'a', TODAY, 6, 30, { gymLoads: [{ name: 'Leg', kg: 60 }], submittedAt: `${TODAY}T10:00:00Z` }),
      makeAnswer('academia', 'a', TODAY, 6, 30, { gymLoads: [{ name: 'Leg', kg: 65 }], submittedAt: `${TODAY}T18:00:00Z` }),
    ];
    const g = gymSeries(sameDay, 'a', 'Leg', '2026-12-01', TODAY);
    expect(g.firstKg).toBe(60);
    expect(g.lastKg).toBe(65);
  });
});

describe('timeSummaries', () => {
  const t = (id: string, date: string, event: string, course: string, time: string, seconds: number, athleteId = 'a') =>
    ({ id, date, event, course, time, seconds, type: 'Treino', athleteId, distance: 100 } as unknown as SwimTime);

  it('melhor tempo e melhora desde o primeiro registro, por prova e piscina', () => {
    const rows = timeSummaries([
      t('1', '2026-10-01', '100m Livre', '50m', '01:05.00', 65),
      t('2', '2026-11-01', '100m Livre', '50m', '01:03.77', 63.77),
      t('3', '2026-11-10', '100m Livre', '50m', '01:04.50', 64.5),
      t('4', '2026-11-05', '100m Livre', '25m', '01:02.00', 62),
      t('5', '2026-11-05', '50m Livre', '25m', '00:28.00', 28, 'b'),
    ], 'a');
    expect(rows).toHaveLength(2);
    const long = rows.find((r) => r.key === '100m Livre · 50m')!;
    expect(long.best.time).toBe('01:03.77');
    expect(long.improvement).toBe(1.23);
    expect(long.count).toBe(3);
    expect(rows.find((r) => r.key === '100m Livre · 25m')!.count).toBe(1);
  });
});
