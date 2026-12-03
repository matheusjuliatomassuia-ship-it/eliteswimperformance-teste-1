// Categoria da natação pela data de nascimento (regra CBDA/FAP):
// a idade que vale é a que o atleta completa no ano da temporada
// (ano atual - ano de nascimento). Muda sozinha na virada do ano.
// Se o técnico corrigiu a categoria do atleta, vale a dele.
import { MOCK_GROUPS, categoryName } from '../../constants';

export const seasonYear = () => new Date().getFullYear();

// Idade na temporada; null se não houver data de nascimento
export function ageInSeason(birthDate?: string | null, year = seasonYear()): number | null {
  const born = Number((birthDate || '').slice(0, 4));
  return born > 1900 ? year - born : null;
}

export function categoryFromAge(age: number): string {
  if (age <= 8) return 'premirim';
  if (age === 9) return 'mirim1';
  if (age === 10) return 'mirim2';
  if (age === 11) return 'petiz1';
  if (age === 12) return 'petiz2';
  if (age === 13) return 'infantil1';
  if (age === 14) return 'infantil2';
  if (age === 15) return 'juvenil1';
  if (age === 16) return 'juvenil2';
  if (age === 17) return 'junior1';
  if (age <= 19) return 'junior2';
  return 'senior';
}

export interface AthleteCategory {
  id: string;          // código (ex.: juvenil2)
  name: string;        // para mostrar (ex.: JUVENIL 2)
  byCoach: boolean;    // true = o técnico corrigiu
}

// Categoria que vale: a do técnico (se ele corrigiu) ou a calculada pela data
export function athleteCategory(birthDate?: string | null, coachCategory?: string | null): AthleteCategory | null {
  if (coachCategory && MOCK_GROUPS.some((g) => g.id === coachCategory)) {
    return { id: coachCategory, name: categoryName(coachCategory), byCoach: true };
  }
  const age = ageInSeason(birthDate);
  if (age == null) return null;
  const id = categoryFromAge(age);
  return { id, name: categoryName(id), byCoach: false };
}
