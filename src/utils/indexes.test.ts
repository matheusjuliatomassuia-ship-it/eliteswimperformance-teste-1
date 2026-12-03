// Testes de quem tem índice e de qual coluna da tabela vale (temporada 2026)
import { describe, it, expect, vi } from 'vitest';
import { indexColumn, checkIndexes, competitiveAge } from './indexes';

vi.mock('../supabaseSync', () => ({ supabase: {} }));

describe('indexColumn: quem tem índice', () => {
  it('Pré-Mirim e Mirim (até 10 anos): sem índice', () => {
    [8, 9, 10].forEach((age) => {
      expect(indexColumn('FAP', age, 'INV', '50m')).toBeNull();
      expect(indexColumn('CBDA', age, 'INV', '50m')).toBeNull();
    });
  });

  it('Petiz (11 e 12): só Paulista', () => {
    expect(indexColumn('FAP', 11, 'INV', '50m')).toBe(0);
    expect(indexColumn('FAP', 12, 'VER', '50m')).toBe(3);
    expect(indexColumn('CBDA', 11, 'INV', '50m')).toBeNull();
    expect(indexColumn('CBDA', 12, 'VER', '50m')).toBeNull();
  });

  it('Infantil 1 (13): Brasileiro e Paulista', () => {
    expect(indexColumn('CBDA', 13, 'INV', '50m')).toBe(0);
    expect(indexColumn('FAP', 13, 'VER', '50m')).toBe(5);
  });

  it('Júnior 2 e Sênior usam o mesmo Paulista; Sênior não tem Brasileiro de categoria', () => {
    expect(indexColumn('FAP', 19, 'INV', '50m')).toBe(13);
    expect(indexColumn('FAP', 25, 'INV', '50m')).toBe(13);
    expect(indexColumn('CBDA', 19, 'INV', '50m')).toBe(9);
    expect(indexColumn('CBDA', 25, 'INV', '50m')).toBeNull();
  });
});

describe('checkIndexes', () => {
  it('Petiz recebe só índices Paulistas (sem Lenk e Finkel)', () => {
    const checks = checkIndexes('01:00.00', '100m Livre', '50m', 'M', 12);
    expect(checks.length > 0).toBe(true);
    expect(checks.every((c) => c.org === 'FAP' && !c.meet)).toBe(true);
  });

  it('Mirim não recebe nenhum índice', () => {
    expect(checkIndexes('01:00.00', '100m Livre', '50m', 'M', 10)).toEqual([]);
  });

  it('Infantil e Juvenil: Brasileiro, Paulista e os Troféus Maria Lenk e José Finkel', () => {
    [13, 16].forEach((age) => {
      const orgs = checkIndexes('01:00.00', '100m Livre', '50m', 'M', age).map((c) => c.meet ?? `${c.org}-${c.season}`);
      expect(orgs).toEqual(['FAP-INV', 'FAP-VER', 'CBDA-INV', 'CBDA-VER', 'Maria Lenk', 'José Finkel']);
    });
  });

  it('Sênior: Paulista (do Júnior 2) e Lenk/Finkel, sem Brasileiro de categoria', () => {
    const orgs = checkIndexes('00:50.00', '100m Livre', '50m', 'M', 25).map((c) => c.meet ?? `${c.org}-${c.season}`);
    expect(orgs).toEqual(['FAP-ANUAL', 'Maria Lenk', 'José Finkel']);
  });

  it('Lenk e Finkel conferem o tempo com a coluna certa', () => {
    const lenk = checkIndexes('00:50.80', '100m Livre', '50m', 'M', 16).find((c) => c.meet === 'Maria Lenk')!;
    expect(lenk.target).toBe('00:50.83');
    expect(lenk.reached).toBe(true);
    const finkel = checkIndexes('00:50.80', '100m Livre', '50m', 'M', 16).find((c) => c.meet === 'José Finkel')!;
    expect(finkel.target).toBe('00:51.76');
    expect(finkel.reached).toBe(true);
  });

  it('competitiveAge: categoria corrigida vale mais que a data', () => {
    expect(competitiveAge('2010-05-10', 'Petiz 2')).toBe(12);
  });
});
