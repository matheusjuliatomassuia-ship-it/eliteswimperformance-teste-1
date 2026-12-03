// Índices oficiais (CBDA e FAP) para um tempo, uma prova e um atleta.
// Mesma regra usada no quadro de Recordes (MyTimes.tsx): idade competitiva
// pelo ano de nascimento (temporada 2026) ou, sem data, pela categoria.
import { OFFICIAL_INDICES_DATA } from '../../constants/indicesData';
import { timeToSeconds } from '../../constants';
import { ageInSeason } from './category';

export type Season = 'INV' | 'VER' | 'ANUAL';
export type PoolKey = '25m' | '50m';

export interface IndexCheck {
  org: 'CBDA' | 'FAP';
  season: Season;
  target: string;      // tempo do índice (00:58.20)
  reached: boolean;
  diff: number;        // segundos: negativo = abaixo do índice (alcançou)
}

const CATEGORY_AGE: [RegExp, number][] = [
  [/pr[eé].?mirim/, 8], [/mirim ?1/, 9], [/mirim ?2/, 10],
  [/petiz ?1/, 11], [/petiz ?2/, 12], [/infantil ?1/, 13], [/infantil ?2/, 14],
  [/juvenil ?1/, 15], [/juvenil ?2/, 16], [/j[uú]nior ?1/, 17], [/j[uú]nior ?2/, 18],
  [/s[eê]nior/, 20], [/mirim/, 10],
];

// Idade que vale para os índices: a da categoria corrigida pelo técnico, senão
// a idade na temporada (ano atual - ano de nascimento), senão 16 (padrão)
export function competitiveAge(birthDate?: string, category?: string): number {
  const cat = (category || '').toLowerCase();
  for (const [re, age] of CATEGORY_AGE) if (re.test(cat)) return age;
  return ageInSeason(birthDate) ?? 16;
}

function column(org: 'CBDA' | 'FAP', age: number, season: 'INV' | 'VER', pool: PoolKey): number {
  if (org === 'CBDA') {
    if (age <= 13) return season === 'INV' ? 0 : 1;
    if (age === 14) return season === 'INV' ? 2 : 3;
    if (age === 15) return season === 'INV' ? 4 : 5;
    if (age === 16) return season === 'INV' ? 6 : 7;
    if (age === 17) return 8;
    if (age <= 19) return 9;
    return pool === '50m' ? 10 : 11;
  }
  if (age <= 11) return season === 'INV' ? 0 : 1;
  if (age === 12) return season === 'INV' ? 2 : 3;
  if (age === 13) return season === 'INV' ? 4 : 5;
  if (age === 14) return season === 'INV' ? 6 : 7;
  if (age === 15) return season === 'INV' ? 8 : 9;
  if (age === 16) return season === 'INV' ? 10 : 11;
  if (age === 17) return 12;
  return 13;
}

// Confere o tempo contra os índices das duas federações nas duas temporadas.
// Índices que valem o ano todo (Júnior/Sênior) aparecem uma vez só.
export function checkIndexes(time: string, event: string, pool: PoolKey, gender: 'M' | 'F', age: number): IndexCheck[] {
  const seconds = timeToSeconds(time);
  if (!seconds) return [];
  const result: IndexCheck[] = [];
  (['FAP', 'CBDA'] as const).forEach((org) => {
    const row: string[] | undefined = OFFICIAL_INDICES_DATA[org]?.[gender]?.[pool]?.[event];
    if (!row) return;
    const inv = column(org, age, 'INV', pool);
    const ver = column(org, age, 'VER', pool);
    const cols: [Season, number][] = inv === ver ? [['ANUAL', inv]] : [['INV', inv], ['VER', ver]];
    cols.forEach(([season, col]) => {
      const target = row[col];
      if (!target || target === '---') return;
      const diff = Math.round((seconds - timeToSeconds(target)) * 100) / 100;
      result.push({ org, season, target, reached: diff <= 0, diff });
    });
  });
  return result;
}

export function categoryLabel(age: number): string {
  if (age <= 8) return 'Pré-Mirim';
  if (age === 9) return 'Mirim 1';
  if (age === 10) return 'Mirim 2';
  if (age === 11) return 'Petiz 1';
  if (age === 12) return 'Petiz 2';
  if (age === 13) return 'Infantil 1';
  if (age === 14) return 'Infantil 2';
  if (age === 15) return 'Juvenil 1';
  if (age === 16) return 'Juvenil 2';
  if (age === 17) return 'Júnior 1';
  if (age <= 19) return 'Júnior 2';
  return 'Sênior';
}

export const SEASON_LABEL: Record<Season, string> = { INV: 'Inverno', VER: 'Verão', ANUAL: 'ano todo' };
