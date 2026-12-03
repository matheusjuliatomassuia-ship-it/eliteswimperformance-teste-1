// Testes da categoria pela data de nascimento
import { describe, it, expect, vi } from 'vitest';
import { ageInSeason, categoryFromAge, athleteCategory, seasonYear } from './category';

vi.mock('../supabaseSync', () => ({ supabase: {} }));

describe('ageInSeason (idade que o atleta completa no ano)', () => {
  it('usa só o ano: nascido em 2010 tem 16 em 2026, antes ou depois do aniversário', () => {
    expect(ageInSeason('2010-05-10', 2026)).toBe(16);
    expect(ageInSeason('2010-12-31', 2026)).toBe(16);
  });

  it('sem data de nascimento devolve null', () => {
    expect(ageInSeason(null, 2026)).toBeNull();
    expect(ageInSeason('', 2026)).toBeNull();
    expect(ageInSeason(undefined, 2026)).toBeNull();
  });
});

describe('categoryFromAge', () => {
  const table: [number, string][] = [
    [6, 'premirim'], [8, 'premirim'], [9, 'mirim1'], [10, 'mirim2'], [11, 'petiz1'], [12, 'petiz2'],
    [13, 'infantil1'], [14, 'infantil2'], [15, 'juvenil1'], [16, 'juvenil2'], [17, 'junior1'],
    [18, 'junior2'], [19, 'junior2'], [20, 'senior'], [35, 'senior'],
  ];
  it.each(table)('%i anos → %s', (age, category) => {
    expect(categoryFromAge(age)).toBe(category);
  });
});

describe('athleteCategory', () => {
  it('sem data e sem correção do técnico: sem categoria', () => {
    expect(athleteCategory(null, null)).toBeNull();
  });

  it('calcula pela data quando o técnico não corrigiu', () => {
    const birth = `${seasonYear() - 16}-03-01`;
    expect(athleteCategory(birth, null)).toMatchObject({ id: 'juvenil2', byCoach: false });
  });

  it('a correção do técnico vale mais que a data', () => {
    const birth = `${seasonYear() - 16}-03-01`;
    expect(athleteCategory(birth, 'junior1')).toMatchObject({ id: 'junior1', byCoach: true });
  });

  it('correção com código inválido é ignorada', () => {
    const birth = `${seasonYear() - 12}-03-01`;
    expect(athleteCategory(birth, 'xyz')).toMatchObject({ id: 'petiz2', byCoach: false });
  });
});
